// Bütün hatların geometrisini kurar; bozuk profil veya durak arar.
import { build } from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const f = path.join(os.tmpdir(), 'chk-' + process.pid + '.mjs');
await build({ stdin: { contents: "export * from './src/data.js';export * from './src/track.js';export * from './src/kinds.js'", resolveDir: process.cwd() }, bundle: true, format: 'esm', outfile: f, loader: { '.gz': 'base64' }, logLevel: 'error' });
const { net, loadNet, Track, spec } = await import(pathToFileURL(f)); fs.unlinkSync(f); await loadNet();
let n = 0, bad = []; const t0 = Date.now(), st = {};
for (const l of net.lines) for (let d = 0; d < l.v.length; d++) { const sp = spec(l), T = new Track(l, d, sp); n++; let mg = 0, nan = 0, my = -1e9, mi = 1e9; for (let i = 1; i < T.n; i++) { const g = Math.abs(T.Y[i] - T.Y[i - 1]) / T.ds; mg = Math.max(mg, g); if (!isFinite(T.Y[i] + T.X[i] + T.K[i])) nan++; my = Math.max(my, T.Y[i]); mi = Math.min(mi, T.Y[i]); }
  if (nan || T.stops.length < 2 || mg > sp.grade * 1.5 + .02 && l.k !== 'aerial') bad.push([l.r, d, 'nan' + nan, 'durak' + T.stops.length, 'eğim' + mg.toFixed(3)].join(' '));
  if (l.k !== 'bus' && l.k !== 'ferry' && d === 0) console.log(l.r.padEnd(5), T.stops.length, (T.L / 1000).toFixed(1) + 'km', 'eğim', mg.toFixed(3), 'y', mi.toFixed(0), my.toFixed(0), 'tünel%', (T.ty.filter(q => q === 1).length / T.n * 100).toFixed(0), 'viyadük%', (T.ty.filter(q => q === 2).length / T.n * 100).toFixed(0), 'tabela', T.signs.length, 'Vort', (T.V.reduce((a, b) => a + b, 0) / T.n).toFixed(0)); }
console.log(n, 'güzergâh', Date.now() - t0, 'ms; sorunlu', bad.length, bad.slice(0, 20));
