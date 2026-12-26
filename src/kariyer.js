// Kariyer: vardiya, günlük görev, maaş, araç belgesi ve hat açma. Serbest sürüşten bağımsız saklanır.
import { net, rng, hash } from './data.js';
export const LV = [[0, 'Stajyer'], [400, 'Sürücü'], [1400, 'Kıdemli sürücü'], [3500, 'Usta sürücü'], [8000, 'Baş sürücü'], [16000, 'Filo şefi']];
// p: belge ücreti, l: gereken kıdem, m: maaş çarpanı, km: bir görevin uzunluğu, h: yeni hat ücreti, f: belgeyle gelen hat
export const ARAC = { bus: { p: 2500, l: 0, m: 1, km: 4.5, h: 900, f: '22' }, tram: { p: 4000, l: 0, m: 1.05, km: 4, h: 2500, f: 'T1' }, aerial: { p: 2000, l: 0, m: .8, km: 9, h: 800, f: 'TF2' }, funicular: { p: 2200, l: 0, m: .8, km: 9, h: 800, f: 'F1' }, metro: { p: 7000, l: 1, m: 1.2, km: 7, h: 4000, f: 'M2' }, metrobus: { p: 9000, l: 1, m: 1.25, km: 8, h: 2500, f: '34' }, ferry: { p: 12000, l: 2, m: 1.5, km: 99, h: 2500, f: '' }, marmaray: { p: 18000, l: 3, m: 1.5, km: 11, h: 6000, f: 'B1' }, yht: { p: 35000, l: 4, m: 1.6, km: 1, h: 12000, f: 'YHT' } };
export const VARD = [['sabah', 'Sabah', 6.5, 1], ['ogle', 'Öğle', 12, 1], ['aksam', 'Akşam', 17.5, 1.1], ['gece', 'Gece', 22.5, 1.25]];
export const START = ['bus', 'tram', 'funicular'];
export const day = (d = new Date()) => d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();
export const level = K => { let i = 0; LV.forEach((q, j) => { if (K.xp >= q[0]) i = j; }); return i; };
const byId = id => net.lines.find(l => l.id === id);
export const firstLine = k => { const L = net.lines.filter(l => l.k === k), f = ARAC[k].f; return L.find(l => f && l.r === f) || [...L].sort((a, b) => a.v[0].L - b.v[0].L)[k === 'ferry' ? 2 : 0] || L[0]; };
export const fresh = k => ({ v: 1, xp: 0, para: 0, kz: 0, is: 0, vs: 0, arac: [k], hat: [firstLine(k).id], vd: null, gun: 0 });
export const linePrice = l => Math.round(ARAC[l.k].h * (.7 + Math.min(1.6, l.v[0].L / 20000)) / 100) * 100;
export const lines = K => K.hat.map(byId).filter(Boolean);
// hattın bir parçası: süresi uzun olmayan bir görev
function part(l, r) { let b = null; for (let i = 0; i < 8; i++) { const q = piece(l, r), k = km(l, q); if (!b || k < km(l, b)) b = q; if (k <= ARAC[l.k].km * 2.2) return q; } return b; }
const km = (l, q) => { const d = l.v[q.dir].d; return (d[q.to] - d[q.from]) / 1000; };
function piece(l, r) { const A = ARAC[l.k], mx = Math.max(...l.v.map(d => d.L)), V = l.v.map((d, i) => i).filter(i => l.v[i].L > mx * .6 || l.k === 'yht'), dir = V[(r() * V.length) | 0], d = l.v[dir], n = d.s.length; if (d.L / 1000 <= A.km * 1.4 || n < 4) return { id: l.id, dir, from: 0, to: n - 1 }; let from = (r() * (n - 2)) | 0, to; const go = a => { let b = a + 1; while (b < n - 1 && (d.d[b] - d.d[a]) / 1000 < A.km && b - a < 8) b++; return b; }; to = go(from); while (from > 0 && (d.d[to] - d.d[from]) / 1000 < A.km * .6 && to - from < 8) from--; return { id: l.id, dir, from, to }; }
const SKY = [['clear', 1], ['clear', 2], ['rain', 1], ['rain', 2], ['fog', 1], ['snow', 1]];
export function shift(K, v) { const [k, , h, z] = VARD.find(q => q[0] === v), r = rng(hash(v + day() + ':' + K.vs + ':' + K.is)), L = lines(K), G = []; for (let i = 0; i < 3; i++) { const l = L[(r() * L.length) | 0], w = SKY[(r() ** 1.5 * 6) | 0]; G.push({ ...part(l, r), h: h + i * .9, w: w[0], lv: w[1], z, dep: i === 0 ? 1 : i === 2 ? 2 : 0, ok: 0 }); } return { k, G, i: 0 }; }
// her gün değişen tek özel görev; belgelerin arasından seçilir
const GUN = [{ t: 'Tam zamanında', x: 'Tarifeye uy, 80 puanı geç.', w: 'clear', lv: 1 }, { t: 'Sağanakta sefer', x: 'Şiddetli yağmurda 80 puanı geç.', w: 'rain', lv: 3 }, { t: 'Sisli sabah', x: 'Görüş düşük, 80 puanı geç.', w: 'fog', lv: 3 }, { t: 'Zayıf fren', x: 'Fren gücü düştü, erken yavaşla ve 80 puanı geç.', w: 'clear', lv: 1, m: { brake: .7 } }, { t: 'Karlı akşam', x: 'Kaygan yolda 80 puanı geç.', w: 'snow', lv: 2 }, { t: 'Yorgun motor', x: 'Çekiş zayıf, 80 puanı geç.', w: 'clear', lv: 2, m: { weak: 1 } }];
export function daily(K) { const D = day(); if (K.gt?.d === D) return K.gt; const r = rng(hash('gun' + D)), L = lines(K), g = GUN[(r() * GUN.length) | 0]; return K.gt = { d: D, ...part(L[(r() * L.length) | 0], r), h: [7.5, 9, 13, 18, 20][(r() * 5) | 0], ...g, z: 2, dep: 0, ok: 0 }; }
export const info = g => { const l = byId(g.id); if (!l) return null; const d = l.v[g.dir]; return { line: l, a: d.s[g.from], b: d.s[g.to], km: (d.d[g.to] - d.d[g.from]) / 1000, n: g.to - g.from }; };
const base = g => { const q = info(g); return (350 + Math.min(40, q.km) * 70 + q.n * 60) * ARAC[q.line.k].m * (g.z || 1); };
export const guess = g => Math.round(base(g) / 10) * 10;
// maaş dökümü; oto: otomatik sürülen süre payı
export function pay(g, r, oto) { const b = base(g), S = [0, 0, .7, .9, 1.1, 1.3][r.stars], L = [], add = (t, v) => { v = Math.round(v / 10) * 10; if (v) L.push([t, v]); return v; }; let s = 0; if (r.stars > 1) { s += add('Sefer ücreti', b * (1 - .7 * oto)); s += add('Hizmet notu', b * (S - 1) * (1 - oto)); if (r.fixed) s += add(`${r.fixed} arıza giderildi`, 150 * r.fixed * (1 - oto)); if (!r.pens.length) s += add('Kuralsız iş yok', b * .1 * (1 - oto)); } return { L, s: Math.max(0, s) }; }
