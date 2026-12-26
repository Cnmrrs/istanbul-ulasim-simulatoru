// Makas, depo ve tek hat çalışması: geometri (hat eksenine göre yanal konum) ve tren yolu mantığı.
import { rng, hash, height } from './data.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sstep = u => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
export const hasYard = k => k === 'metro' || k === 'marmaray' || k === 'tram';
export const YW = 4.8, YN = 3; // yol aralığı, ana yolun yanındaki depo yolu sayısı
export function yardDims(sp) { const tr = sp.kind === 'tram', sw = tr ? 30 : 48; return { sw, R: tr ? 75 : 230, a: sp.plat / 2 + 12, gap: tr ? 26 : 34, store: sp.train + 30, v: tr ? 15 : 25 }; }
// hattın ucundan dışarıya, depoya uygun yöne kıvrılan uzatma noktaları; uygun yer yoksa null
export function yardExt(P, D, sp, tunnel, raw) {
  const d = yardDims(sp), len = d.gap + YN * d.sw + d.store, h0 = height(...P); let best = null; if (h0 < 2) return null;
  for (const deg of [0, 15, -15, 30, -30, 50, -50, 70, -70, 90, -90]) { const an = deg * Math.PI / 180, L1 = Math.abs(an) * d.R, pts = []; let x = P[0], z = P[1], h = Math.atan2(D[1], D[0]), s = 0; const T = d.a + L1 + len + 45; let ok = 1, lo = 1e9, hi = -1e9; while (s < T) { const st = Math.min(8, T - s); if (s >= d.a && s < d.a + L1) h += Math.sign(an) * st / d.R; x += Math.cos(h) * st; z += Math.sin(h) * st; s += st; pts.push([x, z]); const y = height(x, z); if (y < (tunnel ? 1.5 : 1.2)) { ok = 0; break; } if (s > d.a) { lo = Math.min(lo, y); hi = Math.max(hi, y); } if (s > d.a + 60) for (const q of raw) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < 2500) { ok = 0; break; } if (!ok) break; }
    if (!ok) continue; const rel = Math.max(hi, h0) - Math.min(lo, h0), cost = rel + Math.abs(deg) * .06; if (rel > (tunnel ? sp.depth - 6 : 13)) continue; if (!best || cost < best.cost) best = { cost, pts, arc: L1, len: T }; }
  return best;
}
export function makeYard(end, st, arc, sp) { // s konumları; e = +1 hat sonu, −1 hat başı
  const d = yardDims(sp), e = end ? 1 : -1, o = st.s + e * (d.a + arc + d.gap), y = { end, e, sw: d.sw, v: d.v, toe: [0, 1, 2].map(i => o + e * i * d.sw), ladder: o + e * YN * d.sw, st }; const q = [o - e * 4, y.ladder + e * (d.store - 8)]; y.a = Math.min(...q); y.b = Math.max(...q); y.store = [Math.min(y.ladder, q[1]), Math.max(y.ladder, q[1])]; y.front = end ? y.ladder + sp.train + 6 : y.ladder - 9; y.sig = end ? o - 14 : y.ladder - 1; y.buf = end ? y.front + 5 : y.front - sp.train - 5;
  y.lat = (r, s) => { let x = 0; for (let i = 0; i < r; i++) x += YW * sstep((s - y.toe[i]) * e / d.sw); return x; }; return y;
}
// iki makasla karşı hatta geçilen çalışma bölgesi
export function findWork(t, from, to, seed) {
  const { sp } = t; if (!hasYard(sp.kind) || !sp.opp || t.line.r === 'T3') return null; const c = [], r = rng(hash(t.line.id) + seed * 7919), Lc = sp.kind === 'tram' ? 34 : 52, need = 60 + Lc * 2 + 110 + 50; const okAt = i => t.ty[i] === 0 || t.ty[i] === 1 && (sp.kind === 'tram' || sp.kind === 'metro' && sp.tunnel !== 'bore');
  for (let i = from; i < to; i++) { const A = t.stops[i].b + 70, B = t.stops[i + 1].a - 45; for (let s = A; s + need < B; s += 40) { let ok = 1; for (let q = s - 30; q <= s + need; q += 9) { const k = t.ix(q); if (!okAt(k) || t.ty[k] !== t.ty[t.ix(s)] || Math.abs(t.K[k]) > (sp.kind === 'tram' ? .006 : .0028)) { ok = 0; break; } } if (ok) c.push([s + 40, i]); } }
  if (!c.length) return null; const [a, leg] = c[Math.floor(r() * c.length)], mid = 110, w = { a, Lc, c: a + Lc + mid, leg, o: sp.opp, v: sp.kind === 'tram' ? 20 : 30 }; w.b = w.c + Lc; w.lat = s => w.o * (sstep((s - w.a) / Lc) - sstep((s - w.c) / Lc)); w.w0 = w.a + Lc + 8; w.w1 = w.c - 8; return w;
}
export class Route { // seferin makas listesi; makas durumu st: 0 düz, 1 sapan, null hareket hâlinde
  constructor(sim) {
    this.sim = sim; const { t, o } = sim, Y = t.yards || {}, r = rng(hash(t.line.id + 'depo') + (o.seed || 0)); this.r0 = 0; this.taken = 0; this.L = []; this.n = 0; const mk = q => { q.st = 0; q.pos = 0; q.t = 0; q.no = ++this.n; this.L.push(q); return q; };
    for (const e of ['start', 'end']) { const y = Y[e]; if (!y) continue; const p = [0, 1, 2, 3].sort(() => r() - .5); y.free = p.filter(q => q)[0]; y.occ = p.filter(q => q && q !== y.free).slice(0, 2); if (r() < .5) y.occ.pop(); }
    this.out = o.depot & 1 && o.from === 0 && Y.start ? Y.start : null; this.in = o.depot & 2 && o.to === t.stops.length - 1 && Y.end ? Y.end : null; if (this.out) { this.r0 = this.out.free; for (let i = this.r0 - 1; i >= 0; i--) mk({ id: 's' + i, s: this.out.toe[i], hold: this.out.toe[i] - this.out.sw, pass: this.out.toe[i] - this.out.sw, need: 1, req: 1, side: 1, y: this.out }); }
    if (t.work) { const w = t.work; mk({ id: 'w0', s: w.a, hold: w.a, pass: w.a, need: 1, req: 1, side: Math.sign(w.o), w }); mk({ id: 'w1', s: w.c, hold: w.c, pass: w.c, need: 1, req: 1, side: -Math.sign(w.o), w }); }
    if (this.in) for (let i = 0; i < YN; i++) mk({ id: 'e' + i, i, s: this.in.toe[i], hold: this.in.toe[i], pass: this.in.toe[i], need: i < this.in.free ? 1 : 0, req: 0, side: 1, y: this.in }); this.by = new Map(this.L.map(q => [q.id, q]));
  }
  lat(s) { const t = this.sim.t, Y = t.yards; let x = 0; if (this.r0 && s < this.out.b + 5) x = this.out.lat(this.r0, s); if (t.work && s > t.work.a && s < t.work.b) x += t.work.lat(s); if (this.taken && s > this.in.a) x += this.in.lat(this.taken, s); return x; }
  active() { const S = this.sim; return this.L.filter(q => !q.done && !(q.y === this.in && this.in && (S.phase !== 'in' || this.road !== undefined))); }
  group() { const a = this.active(), s = this.sim.s; if (!a.length || a[0].hold - s > 650) return []; const f = a[0]; return a.filter(q => q.y === f.y && q.w === f.w); }
  current() { const g = this.group(); return g.find(q => q.req && q.st !== q.need && !q.t) || g[0]; }
  throwTo(q, st, quiet) { const S = this.sim; if (!q || q.t) return; if (q.st === st) return quiet || S.emit('msg', [`Makas ${q.no} zaten ${st ? this.sideName(q) : 'düz'}`, 'info']); if (S.s > q.hold - 6 && S.v > .1) return S.emit('msg', [`Makas ${q.no} kilitli, tren çok yakın`, 'warn']); q.to = st; q.st = null; q.t = 1.7; S.emit('point', q); }
  sideName(q) { return q.side > 0 ? 'sağa' : 'sola'; }
  steer(d) { const q = this.current(); if (!q) return this.sim.emit('msg', ['Yakında makas yok', 'info']); this.throwTo(q, d === q.side ? 1 : 0); } // d: −1 sol, +1 sağ
  toggle(id) { const q = this.by.get(id); if (q && this.group().includes(q) && q.st !== null) this.throwTo(q, q.st ? 0 : 1); }
  clear(k) { const g = this.L.filter(q => k === 'out' ? q.y && q.y === this.out && q.id[0] === 's' : q.id === k); return g.every(q => q.done || q.st === q.need); }
  update(dt) {
    const S = this.sim; for (const q of this.L) { if (q.t) { q.t -= dt; if (q.t <= 0) { q.t = 0; q.st = q.to; S.emit('locked', q); } } const g = q.st === null ? q.to : q.st; q.pos += clamp(g - q.pos, -dt / 1.4, dt / 1.4); }
    if (S.auto) for (const q of this.active()) if (q.hold - S.s < 700 && q.st !== null && q.st !== q.need) { if (S.time > 2.5 && (this._at || 0) < S.time) { this._at = S.time + .9; this.throwTo(q, q.need, true); } break; }
    for (const q of this.active()) { if (S.s < q.pass) break; if (q.req) { if (q.st !== q.need) { S.s = Math.min(S.s, q.hold); S.v = 0; if (!q.told) { q.told = 1; S.emit('msg', [`Makas ${q.no} ters: ATP treni durdurdu`, 'bad']); } } else q.done = 1; continue; } q.done = 1; const st = q.st ?? q.to; if (st) { this.taken = q.i + 1; if (q.i === YN - 1) this.settle(YN); } else this.settle(q.i); }
  }
  settle(r) { const S = this.sim; this.road = r; if (r === this.in.free) return S.emit('msg', [`Depo yolu ${r}: doğru yol`, 'good']); if (this.in.occ.includes(r)) { S.penalty(`Dolu yola girdin: yol ${r}`, 20); S.eb = true; S.auto = false; this.jam = 1; } else S.penalty(`Yanlış depo yolu: ${r}, istenen ${this.in.free}`, 10); }
}
