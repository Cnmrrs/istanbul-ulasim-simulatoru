// İndirilen harita: karolar tarayıcının IndexedDB'sinde sıkıştırılmış durur, internetsiz de okunur.
// OpenFreeMap kuralı: bir indirme en çok 3000 karo ve 50 MB, en çok 4 eşzamanlı istek, her birini oyuncu başlatır.
import { net, linePts, side } from './data.js';
const db = () => new Promise((ok, no) => { const r = indexedDB.open('istsim-harita', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('t', mode), q = f(t.objectStore('t')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const pipe = async (u8, s) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(s)).arrayBuffer());
let keys = null, wait = null; // inmiş karoların adları
export const have = () => wait ??= (async () => { try { keys = new Set(await tx('readonly', s => s.getAllKeys())); } catch { keys = new Set(); } return keys; })();
export async function local(k) { await have(); if (!keys.has(k)) return undefined; try { const b = await tx('readonly', s => s.get(k)); return b === undefined ? undefined : b.length ? await pipe(b, new DecompressionStream('gzip')) : null; } catch { return undefined; } }
export async function wipe() { await have(); await tx('readwrite', s => s.clear()); keys.clear(); }
const MAXN = 3000, MAXB = 48e6;
// tek indirme işi: durum menü kapanıp açılsa da sürer
export const dl = {
  job: null, hold: () => false,
  async start(id, list, fetchTile, on) {
    if (this.job) return; await have(); const L = list.filter(k => !keys.has(k)).slice(0, MAXN), j = this.job = { id, n: 0, total: L.length, b: 0, stop: false, err: '' }; on?.(j); let i = 0, row = 0;
    const work = async () => { while (i < L.length && !j.stop) { while (this.hold() && !j.stop) await new Promise(r => setTimeout(r, 500)); if (j.stop) break; const k = L[i++]; let u; try { u = await fetchTile(k); row = 0; } catch { if (++row > 3) { j.err = 'İnternet bağlantısı kesildi'; j.stop = true; } continue; } const z = u ? await pipe(u, new CompressionStream('gzip')) : new Uint8Array(0); try { await tx('readwrite', s => s.put(z, k)); } catch { j.err = 'Tarayıcıda yer kalmadı veya saklamaya izin yok'; j.stop = true; break; } keys.add(k); j.n++; j.b += z.length; if (j.b > MAXB) { j.err = 'Bu parça doldu, kalanı için yeniden indir'; j.stop = true; } on?.(j); } };
    await Promise.all([1, 2, 3, 4].map(work)); this.job = null; j.end = true; on?.(j); return j;
  },
  stop() { if (this.job) this.job.stop = true; },
};
// hattın çevresindeki karolar
const R = 1500, one = (tileOf, l, S = new Set()) => { l.v.forEach((v, d) => { const p = linePts(l, d); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[i + 1] || a, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 400)); for (let q = 0; q < n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n, [c, e] = tileOf(x - R, z - R), [f, g] = tileOf(x + R, z + R); for (let X = c; X <= f; X++) for (let Y = e; Y <= g; Y++) S.add(X + ',' + Y); } } }); return S; };
const M = new Map(); export const lineTiles = (tileOf, l) => M.get(l) || (M.set(l, [...one(tileOf, l)]), M.get(l));
let city = null; export function cityTiles(tileOf, mid) { if (!city) { const S = new Set(); for (const l of net.lines) if (l.k !== 'yht') one(tileOf, l, S); city = { av: [], an: [] }; for (const k of S) city[side(...mid(k))].push(k); } return city; }
