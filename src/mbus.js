// Metrobüs yolunun bölümleri (gerçek haritadan): L soldan gidiş, R sağdan gidiş, M normal trafikle ortak yol.
import MB from '../data/metrobus.json';
const sm = u => u * u * (3 - 2 * u), W = { L: 130, M: 140, R: 0 };
// Şeritler: d gidiş yönü (hatla aynı +1), o yanal konum
export const LANES = { L: [[-5.4, -1], [-9.2, -1], [-12.7, -1], [12.7, 1], [16.2, 1], [19.7, 1]], M: [[0, 1], [-3.6, 1], [-7.2, 1], [-12.9, -1], [-16.5, -1], [-20.1, -1]] };
export class Busway {
  constructor(t, map) { const q = MB[t.line.r]?.[t.dir] || [0, 'L'], Z = this.Z = []; for (let i = 0; i < q.length; i += 2) Z.push({ a: i ? map(q[i]) : 0, b: i + 2 < q.length ? map(q[i + 2]) : t.L, k: q[i + 1], i: i / 2 }); this.t = t;
    const A = t.stops[0].a, B = t.stops.at(-1).b; { const i = Z.findLastIndex(z => z.a < A); if (i > 0 && A - Z[i].a < 180) { Z.splice(0, i); Z[0].a = 0; } } while (Z.length > 1 && Z.at(-1).a > B - 80) { Z.pop(); Z.at(-1).b = t.L; } Z.forEach((z, i) => z.i = i);
    // karşı yolun alt geçidi viyadük üstüne kurulmaz: değişim noktası en yakın yer seviyesine alınır
    for (let i = 1; i < Z.length; i++) { const p = Z[i - 1], z = Z[i]; if (p.k === 'M' || z.k === 'M') continue; const d = z.k === 'L' ? 1 : -1; let s = z.a, n = 0; const ok = s => { for (let q = 0; q <= 32; q += 4) if (t.type(s + d * q) !== 0) return false; return true; }; while (!ok(s) && n++ < 160) s += d * 4; if (n < 160) p.b = z.a = s; } }
  at(s) { const Z = this.Z; for (const z of Z) if (s < z.b) return z; return Z.at(-1); }
  kind(s) { return this.at(s).k; }
  // bölüm değişirken yolun ne kadar açıldığı: 0 yerinde, 1 en açık
  slide(s, z = this.at(s)) { const w = W[z.k]; if (!w) return 0; const e = Math.min(z.i ? s - z.a : 1e9, z.i < this.Z.length - 1 ? z.b - s : 1e9); return e >= w ? 0 : 1 - sm(Math.max(0, e / w)); }
  // bir şeridin ya da yol parçasının bu noktadaki yanal kayması
  lat(s, o, z = this.at(s)) { const k = this.slide(s, z); return !k ? 0 : z.k === 'M' ? -10 * k : o > 11 ? 8 * k : o > 6 ? 4.4 * k : -8 * k; }
  // karşı yönün metrobüsü nerede: sağda, solda ya da bu yolda yok
  opp(s) { const z = this.at(s); return z.k === 'R' ? null : z.k === 'M' ? -20.1 + this.lat(s, -20.1, z) : 8.6 + this.lat(s, 8.6, z); }
  // yolun kapladığı en: bina ve ağaç buraya giremez
  foot(s) { const z = this.at(s), k = this.slide(s, z); if (z.k === 'L') return [-16.6 - 8 * k, 24.4 + 8 * k]; if (z.k === 'M') return [-22.8 - 10 * k, 4]; return this.t.stationAt(s, 4) ? [-7, 12] : [-5, 5]; }
  cuts() { const o = []; for (const z of this.Z) { const w = W[z.k]; if (z.i) o.push(z.a, z.a + w); if (z.i < this.Z.length - 1) o.push(z.b - w); } return o; }
}
