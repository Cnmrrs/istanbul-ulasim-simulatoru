// Metrobüs bölümleri: her durak kendi bölümünde mi, geçişler durağa çakışıyor mu, yol çizimi ve şeritler tutarlı mı
import { build } from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const src = `export * from './data.js'; export * from './track.js'; export * from './kinds.js'; export * from './world.js'; export * from './mbus.js';`;
const out = await build({ stdin: { contents: src, resolveDir: 'src' }, bundle: true, format: 'esm', platform: 'node', write: false, loader: { '.gz': 'base64' } }); const f = path.join(os.tmpdir(), `istsim-mb-${process.pid}.mjs`); fs.writeFileSync(f, out.outputFiles[0].text); const { loadNet, net, Track, spec } = await import(pathToFileURL(f)); fs.unlinkSync(f); await loadNet(() => { });
let bad = 0; for (const l of net.lines) if (l.k === 'metrobus') for (let d = 0; d < l.v.length; d++) { const t = new Track(l, d, spec(l)), m = t.mb; console.log(l.r, d, m.Z.map(z => z.k + ' ' + (z.a / 1000).toFixed(2) + '–' + (z.b / 1000).toFixed(2)).join('  '));
  for (const s of t.stops) { const z = m.at(s.s), sl = Math.max(m.slide(s.a), m.slide(s.b)); if (z !== m.at(s.a) || z !== m.at(s.b) || sl > .02) { bad++; console.log('   DURAK GEÇİŞTE', s.name, z.k, (s.s / 1000).toFixed(2), sl.toFixed(2)); } }
  for (const z of m.Z) if (z.i && t.type(z.a) !== 0) console.log('   geçiş köprü üstünde', z.k, (z.a / 1000).toFixed(2), 'tip', t.type(z.a)); }
console.log('sorun', bad);
