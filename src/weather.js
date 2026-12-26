// Hava modeli: tür + şiddet; yolda rastgele ya da gerçek havayla değişir. Gerçek hava: Open-Meteo (anahtarsız, CC BY 4.0).
import { rng } from './data.js';
export const WTYPES = [['live', 'Canlı'], ['clear', 'Güneşli'], ['rain', 'Yağmur'], ['snow', 'Kar'], ['fog', 'Sis'], ['rnd', 'Rastgele']];
export const WLEVELS = { clear: ['Bulut', [[0, 'Yok'], [1, 'Az'], [2, 'Orta'], [3, 'Çok']]], rain: ['Şiddet', [[1, 'Az'], [2, 'Orta'], [3, 'Çok']]], snow: ['Şiddet', [[1, 'Az'], [2, 'Orta'], [3, 'Çok']]], fog: ['Yoğunluk', [[1, 'Az'], [2, 'Orta'], [3, 'Çok']]] };
export const WCHG = [['live', 'Gerçekle değişsin'], ['rnd', 'Rastgele değişsin'], ['same', 'Aynı kalsın']], CDEF = { live: 'live', clear: 'rnd', rain: 'rnd', snow: 'rnd', fog: 'rnd', rnd: 'rnd' };
export const WDEF = { clear: 1, rain: 2, snow: 2, fog: 2, rnd: 1 };
const NAMES = { clear: ['Bulutsuz', 'Az bulutlu', 'Parçalı bulutlu', 'Çok bulutlu'], rain: ['', 'Hafif yağmur', 'Yağmur', 'Şiddetli yağmur'], snow: ['', 'Hafif kar', 'Kar', 'Yoğun kar'], fog: ['', 'Hafif sis', 'Sis', 'Yoğun sis'] };
export const wname = (w, l) => NAMES[w][l];
//        bulut grilik yağmur kar  sis      rüzgâr ıslak örtü gök gürültüsü tutunma
const K = ['cloud', 'grey', 'rain', 'snow', 'fog', 'wind', 'wet', 'cover', 'thunder', 'grip'];
const T = {
  clear: [[.02, 0, 0, 0, .00007, .12, 0, 0, 0, 1], [.3, 0, 0, 0, .0001, .2, 0, 0, 0, 1], [.52, .1, 0, 0, .00013, .32, 0, 0, 0, 1], [.76, .42, 0, 0, .0002, .42, 0, 0, 0, 1]],
  rain: [, [.95, .72, .22, 0, .00045, .22, .55, 0, 0, .92], [1, .86, .55, 0, .0009, .45, .85, 0, 0, .84], [1, .97, 1, 0, .0019, 1, 1, 0, 1, .76]],
  snow: [, [.95, .7, 0, .22, .0006, .14, .15, .45, 0, .8], [1, .82, 0, .55, .0017, .34, .1, .85, 0, .7], [1, .93, 0, 1, .0048, .95, 0, 1, 0, .62]],
  fog: [, [.8, .7, 0, 0, .0022, .08, .1, 0, 0, 1], [.95, .88, 0, 0, .0062, .05, .2, 0, 0, 1], [1, .95, 0, 0, .0145, .03, .3, 0, 0, 1]],
};
export const wparams = (w, l) => Object.fromEntries(K.map((k, i) => [k, T[w][l][i]]));
export const gripOf = (w, l = 2) => T[w]?.[l]?.[9] ?? 1;
const RATE = { wet: [1 / 35, 1 / 150], cover: [1 / 110, 1 / 260] }; // ıslanma ve kuruma hızları
// ---------- gerçek hava ----------
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), KX = Math.cos(41.03 * Math.PI / 180) * 111320, toLL = (x, z) => [41.03 - z / 111050, 29 + x / KX];
const WMO = { 0: ['clear', 0], 1: ['clear', 1], 2: ['clear', 2], 3: ['clear', 3], 45: ['fog', 2], 48: ['fog', 2], 51: ['rain', 1, 'Çiseleme'], 53: ['rain', 1, 'Çiseleme'], 55: ['rain', 1, 'Çiseleme'], 56: ['rain', 1, 'Donan çiseleme'], 57: ['rain', 1, 'Donan çiseleme'], 61: ['rain', 1], 63: ['rain', 2], 65: ['rain', 3], 66: ['rain', 1, 'Donan yağmur'], 67: ['rain', 2, 'Donan yağmur'], 71: ['snow', 1], 73: ['snow', 2], 75: ['snow', 3], 77: ['snow', 1], 80: ['rain', 1, 'Hafif sağanak'], 81: ['rain', 2, 'Sağanak'], 82: ['rain', 3, 'Şiddetli sağanak'], 85: ['snow', 1], 86: ['snow', 3], 95: ['rain', 3, 'Gök gürültülü fırtına'], 96: ['rain', 3, 'Dolulu fırtına'], 99: ['rain', 3, 'Dolulu fırtına'] };
// ölçümü oyunun hava değerlerine çevirir
export function fromMeteo(c) { const q = WMO[c.weather_code] || ['clear', 1], V = Number.isFinite(c.visibility) ? c.visibility : 2e4; let [w, l, nm] = q; if (w === 'fog') l = V < 250 ? 3 : V < 900 ? 2 : 1; const p = wparams(w, l), cc = cl((c.cloud_cover ?? 30) / 100, 0, 1), sn = c.snow_depth || 0; if (w === 'clear') { p.cloud = Math.max(.02, cc * .8); p.grey = cc > .6 ? (cc - .6) * 1.1 : 0; } p.wind = cl((c.wind_speed_10m || 0) / 50, .03, 1); p.fog = cl(Math.max(w === 'fog' ? p.fog * .6 : .00007, 1.73 / Math.max(120, V)), p.fog * .4, .0145); if (w === 'rain') p.thunder = c.weather_code >= 95 ? 1 : 0; if (sn > .01 && (c.temperature_2m ?? 0) < 4) { p.cover = Math.max(p.cover, cl(sn / .08, .25, 1)); p.grip = Math.min(p.grip, .78); } else if (w === 'clear' && c.precipitation > .05) p.wet = .5; return { w, l, p, name: nm || wname(w, l), t: c.temperature_2m, wind: c.wind_speed_10m, key: w + l + (nm || '') }; }
export class LiveSky {
  constructor(pts) { this.pts = pts; this.E = null; this.t = 0; this.busy = null; }
  load(ms = 6000) { return this.busy ??= (async () => { const c = new AbortController(), k = setTimeout(() => c.abort(), ms); try { const G = this.pts.map(p => toLL(p[0], p[1])), j = i => G.map(g => g[i].toFixed(2)).join(), r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${j(0)}&longitude=${j(1)}&current=temperature_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,visibility,snow_depth`, { signal: c.signal }); if (!r.ok) throw Error('hava ' + r.status); let d = await r.json(); if (!Array.isArray(d)) d = [d]; const E = d.map((q, i) => q.current && { x: this.pts[i][0], z: this.pts[i][1], ...fromMeteo(q.current) }).filter(Boolean); if (E.length) { this.E = E; this.t = Date.now(); } } catch { this.till = Date.now() + 60000; } finally { clearTimeout(k); this.busy = null; } return !!this.E; })(); }
  // en yakın ölçüm noktası; ölçüm 10 dakikada bir yenilenir
  at(x, z) { if (Date.now() - this.t > 600000 && Date.now() > (this.till || 0)) this.load(12000); let m = 1e18, r = null; for (const e of this.E || []) { const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < m) { m = d; r = e; } } return r; }
}
// o: weather, lvl, chg (yolda değişim: live, rnd, same), sky (gerçek hava), pos [x, z]
export class Weather {
  constructor(o) {
    this.r = rng((o.seed ?? 1) * 7919 + 17); this.sky = o.sky || null; let w = o.weather || 'clear', l = o.lvl ?? WDEF[w], e = null; this.chg = o.chg || (w === 'rnd' && l ? 'rnd' : 'same'); this.cold = w === 'snow' || w !== 'rain' && this.r() < .32;
    if (w === 'live') { e = this.sky?.at(...(o.pos || [0, 0])); if (e) { w = e.w; l = e.l; this.cold = e.t < 2; } else { this.fail = 1; w = 'rnd'; } } if (this.chg === 'live' && !this.sky?.E) { this.fail = 1; this.chg = 'rnd'; }
    if (w === 'rnd') { const q = this.r(); w = q < .4 ? 'clear' : q < .55 ? 'fog' : this.cold ? 'snow' : 'rain'; l = w === 'clear' ? (this.r() * 4) | 0 : 1 + ((this.r() * 3) | 0); }
    this.w = w; this.l = l; this.nm = e?.name; this.key = e?.key; this.p = e ? { ...e.p } : wparams(w, l); this.a = this.p; this.b = this.p; this.k = 1; this.T = 1; this.t = 0; this.next = this.chg === 'live' ? (e ? 5 : 50) : 45 + this.r() * 65; this.gust = .5; this.minGrip = this.chg === 'same' ? this.p.grip : Math.min(this.p.grip, gripOf(this.cold || this.chg === 'live' && this.sky.E.some(q => q.t < 2) ? 'snow' : 'rain', 3)); }
  get vary() { return this.chg !== 'same'; }
  get name() { return this.nm || wname(this.w, this.l); }
  // rastgele değişim: çoğu kez bir basamak, ara sıra bambaşka bir hava
  pick() { const { w, l } = this, r = this.r(); if (this.r() < .12) this.cold = !this.cold && this.r() < .5; const wet = this.cold ? 'snow' : 'rain'; if (this.r() < .22) { const q = this.r(), n = q < .4 ? 'clear' : q < .75 ? wet : 'fog'; if (n !== w) return [n, n === 'clear' ? 1 + (this.r() * 3 | 0) : 1 + (this.r() * 2 | 0)]; } if (w === 'clear') return l < 2 ? ['clear', r < .75 ? l + 1 : 1 - l] : l === 2 ? (r < .6 ? ['clear', 3] : ['clear', 1]) : r < .68 ? [wet, 1] : r < .84 ? ['fog', 1] : ['clear', 2]; if (l === 1) return r < .55 ? [w, 2] : ['clear', 3]; if (l === 2) return r < .45 ? [w, 3] : [w, 1]; return [w, 2]; }
  go(w, l, T = 35, e = null) { this.w = w; this.l = l; this.nm = e?.name; this.key = e?.key; this.a = { ...this.p }; this.b = e ? { ...e.p } : wparams(w, l); this.k = 0; this.T = T; }
  // sürüş sırasında elle değiştirme
  set(w, l) { if (w === 'live') { this.chg = 'live'; this.next = 0; this.key = null; return; } this.chg = this.chg === 'live' ? 'same' : this.chg; this.cold = w === 'snow' || w !== 'rain' && this.cold; this.go(w, l ?? WDEF[w], 12); this.next = 90 + this.r() * 60; }
  // dt kadar ilerler; hava değiştiyse yeni adı döner
  update(dt, x = 0, z = 0) { this.t += dt; const g = Math.sin(this.t * .31) * .5 + Math.sin(this.t * .83 + 1) * .3 + Math.sin(this.t * 1.9) * .2; this.gust = .7 + .3 * g; let ch = null; if (this.vary && (this.next -= dt) <= 0) { const o = this.name; if (this.chg === 'live') { this.next = 5; const e = this.sky?.at(x, z); if (e && (e.key !== this.key || Math.abs(e.p.cloud - this.b.cloud) + Math.abs(e.p.wind - this.b.wind) > .25)) { this.go(e.w, e.l, 30, e); if (this.name !== o) ch = this.name; } } else { const [w, l] = this.pick(); this.go(w, l); this.next = 60 + this.r() * 95; if (this.name !== o) ch = this.name; } }
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.T); const s = this.k * this.k * (3 - 2 * this.k), p = this.p = { ...this.p }; for (const k of K) if (!RATE[k]) p[k] = k === 'fog' ? Math.exp(Math.log(this.a.fog) * (1 - s) + Math.log(this.b.fog) * s) : this.a[k] + (this.b[k] - this.a[k]) * s; }
    for (const k in RATE) { const d = this.b[k] - this.p[k]; if (Math.abs(d) > 1e-4) { const m = RATE[k][d > 0 ? 0 : 1] * dt; this.p[k] += Math.max(-m, Math.min(m, d)); } } return ch; }
}
