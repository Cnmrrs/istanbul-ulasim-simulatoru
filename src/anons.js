// Araç içi anonslar: hazır ses parçaları art arda çalınır. Oyuncunun kendi kayıtları önceliklidir.
import ray from '../data/anons-ray.json';
const P = { ray, bus: null }, C = new Map(); let ready = null, busP = null; // C: oyuncunun kayıtları, ad → ArrayBuffer
const AD = { '#gi': 'gelecek istasyon', '#gd': 'gelecek durak', '#gk': 'gelecek iskele', '#si': 'son istasyon', '#sd': 'son durak', '#sk': 'son iskele', '#yon': 'yönüne hoş geldiniz', '#akt': 'hattına aktarma yapabilirsiniz', '#aktc': 'hatlarına aktarma yapabilirsiniz', '#esya': 'lütfen eşyalarınızı unutmayınız', '#depo': 'depodan çıkış', '#ilk': 'ilk istasyon', '#bitti': 'sefer sona erdi' };
export const norm = s => s.normalize('NFC').replace(/[Iİı]/g, 'i').toLowerCase().split(';')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const label = k => k[0] === '@' ? k.slice(1) : AD[k] || k, b64 = (s, a, n) => { const o = Math.floor(a / 3) * 4, t = atob(s.slice(o, Math.ceil((a + n) / 3) * 4)), u = new Uint8Array(n), k = a % 3; for (let i = 0; i < n; i++) u[i] = t.charCodeAt(i + k); return u.buffer; };
// ---------- oyuncunun kayıtları (tarayıcının IndexedDB'sinde durur, hiçbir yere gönderilmez) ----------
const db = () => new Promise((ok, no) => { const r = indexedDB.open('istsim-anons', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('k', mode), q = f(t.objectStore('k')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const own = {
  load: () => ready ??= (async () => { try { const k = await tx('readonly', s => s.getAllKeys()), v = await tx('readonly', s => s.getAll()); k.forEach((q, i) => C.set(q, v[i])); } catch { } return C.size; })(),
  async add(files) { await own.load(); let n = 0, bad = []; const c = new OfflineAudioContext(1, 1, 24000); for (const f of files) { const k = norm(f.name.replace(/\.[^.]+$/, '').replace(/^\d+[\s._-]+(?=\p{L})/u, '')); try { if (!k || f.size > 2e7) throw 0; const b = await f.arrayBuffer(); await c.decodeAudioData(b.slice(0)); C.set(k, b); try { await tx('readwrite', s => s.put(b, k)); } catch { own.temp = 1; } n++; } catch { bad.push(f.name); } } return { n, bad }; },
  async clear() { await own.load(); C.clear(); try { await tx('readwrite', s => s.clear()); } catch { } }, get size() { return C.size; }, temp: 0,
};
// otobüs durakları ayrı dosyadadır, yalnız otobüs seferinde yüklenir
export const loadBus = () => busP ??= new Promise(ok => { const e = document.createElement('script'); e.src = 'anons-otobus.js'; e.onload = () => { P.bus = window.__anonsBus || null; ok(!!P.bus); }; e.onerror = () => { busP = null; ok(false); }; document.head.append(e); });
export class Anons {
  constructor(a) { this.a = a; this.q = null; this.on = []; this.busy = false; const c = a.c; if (!c) return; own.load(); if (a.kind === 'bus') loadBus();
    // araç hoparlörü: dar bant, hafif doygunluk, kısa kabin yankısı
    const F = a.F_, hp = this.i = F('highpass', 260, .7), pk = F('peaking', 2100, .8, null, 3.5), lp = F('lowpass', 6200, .6), ws = c.createWaveShaper(), g = this.g = a.G_(.65, a.in), cu = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cu[i] = Math.tanh(x * 1.3) / Math.tanh(1.3); } ws.curve = cu; hp.connect(pk); pk.connect(lp); lp.connect(ws); ws.connect(g);
    const n = c.sampleRate * .32 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * .4; d[i] = i < 300 ? 0 : l * Math.exp(-i / n * 6); } } const cv = c.createConvolver(); cv.buffer = ir; ws.connect(cv); cv.connect(a.G_(a.kind === 'bus' ? .1 : .16, a.in)); }
  raw(k) { const o = C.get(norm(label(k))); if (o) return o.slice(0); for (const p of [P.ray, P.bus]) { const e = p?.i[k]; if (e) return b64(p.b, e[0], e[1]); } return null; }
  // S: cümleler, her biri parça anahtarları dizisi; text: kayıt eksikse tarayıcı sesine gidecek metin
  play(S, text, wait = 1.3) { if (!this.a.voice || !this.a.c) return; this.q = { S, text, wait }; if (!this.busy) this.next(); }
  async next() { const j = this.q, c = this.a.c; this.q = null; if (!j || !c) { this.busy = false; return; } this.busy = true; let end = 0;
    try { await own.load(); if (this.a.kind === 'bus') await loadBus(); const L = []; let miss = false; for (const s of j.S) { const w = C.get(norm(s.map(label).join(''))); if (s.length > 1 && w) L.push([await c.decodeAudioData(w.slice(0)), .4]); else for (let i = 0; i < s.length; i++) { const r = this.raw(s[i]); if (!r) { miss = true; break; } L.push([await c.decodeAudioData(r), i < s.length - 1 ? .06 : .4]); } if (miss) break; }
      if (!this.a.c) return; if (miss) { this.a.say(j.text); end = 4; } else { let t = c.currentTime + j.wait; const t0 = t; this.on = L.map(([b, gap]) => { const s = c.createBufferSource(); s.buffer = b; s.connect(this.i); s.start(t); t += b.duration + gap; return s; }); this.a.duck(t0, t); end = t - c.currentTime; this.last = { text: j.text, n: L.length, dur: t - t0 }; } } catch (e) { this.err = e; }
    this.timer(c.currentTime + end); }
  timer(t) { const c = this.a.c; if (!c || c.state === 'closed') return; if (c.currentTime >= t) return this.next(); setTimeout(() => this.timer(t), 150); } // duraklatınca saat de durur
  stop() { this.q = null; for (const s of this.on) try { s.stop(); } catch { } this.on = []; }
}
