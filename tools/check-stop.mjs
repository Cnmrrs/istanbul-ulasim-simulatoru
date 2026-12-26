// Elle süren iki sürücü: "yardim" durakta hiç fren yapmaz, durma yardımına güvenir; "kacir" her durağı geçip geri gelir.
// node tools/check-stop.mjs <yardim|kacir|yok> <her kaçıncı otobüs> <parça>   (WX=snow:3 ile kaygan zemin)
import { build } from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const src = `export * from './data.js'; export * from './track.js'; export * from './kinds.js'; export * from './world.js'; export * from './sim.js';`;
const out = await build({ stdin: { contents: src, resolveDir: 'src' }, bundle: true, format: 'esm', platform: 'node', write: false, loader: { '.gz': 'base64' } });
const f = path.join(os.tmpdir(), `istsim-stop-${process.pid}.mjs`); fs.writeFileSync(f, out.outputFiles[0].text); const { loadNet, net, Track, spec, World, Sim } = await import(pathToFileURL(f)); fs.unlinkSync(f); await loadNet(() => { });
const mode = process.argv[2] || 'yardim', every = +(process.argv[3] || 60), part = +(process.argv[4] || 0), WX = (process.env.WX || 'clear').split(':'), dt = 1 / 20, R = {}, cl = (v, a, b) => Math.max(a, Math.min(b, v)); let c = 0;
for (const l of net.lines) for (let d = 0; d < l.v.length; d++) {
  if (l.k === 'bus' ? l.i % every !== part % every : c++ % 6 !== part % 6) continue; const sp = spec(l), t = new Track(l, d, sp), w = Object.create(World.prototype); Object.assign(w, { t, sp, kind: sp.kind, signals: [] }); w.makeSignals(); if (l.k === 'ferry') t.stops.forEach((s, i) => s.side = i % 2 ? 1 : -1);
  const n = Math.min(t.stops.length - 1, 12), s = new Sim(t, sp, w, { from: 0, to: n, auto: false, hour: 13, weather: WX[0], lvl: +WX[1] || undefined, line: l, help: true, assist: mode === 'yardim', depot: 0 }), T = R[l.k] ??= { sefer: 0, durak: 0, atlandi: 0, geri: 0, bitmedi: 0, sapma: 0, enCok: 0, ceza: {}, ornek: [] }; T.sefer++; let tk = 0, tgt = 0; const lim = s.plan.at(-1) * 4 + 900, seen = new Set();
  while (!s.done && s.time < lim) {
    if (++tk % 4 === 0) { if (s.back) { if (!seen.has(s.ni)) { seen.add(s.ni); T.geri++; } } else if (s.ds === 'open') { if (s.exch >= 1) s.doors(); } else if (s.ds === 'closed' && !s.asOn) {
      const go = s.served !== s.ni, past = go && s.dist < -s.tolD; if (go && s.v === 0 && Math.abs(s.dist) < s.tolD) { const b = s.st?.berth(s.next); if (b && !s._b) { s._b = 1; T.ornek.push(`${l.r || l.t}/${d} ${b}`); } s.doors(); }
      const sv = s.served; s.served = s.ni; let v = s.target() * .93; s.served = sv; if (mode === 'kacir' && go) { const gap = s.dist + s.tolD + 5; v = Math.min(v, gap > 0 ? Math.sqrt(.8 * s.bNow * gap) + .4 : 0); if (s.v === 0 && s.past) s.key(-1); }
      if (!s.back) s.lever = Math.round((v < .3 ? -1 : cl((v - s.v) * 2 + .1 + (s.flat ? 0 : t.at(s.s, 0, 0, {}).g) * 8 / s.bNow, -1, 1)) * 8) / 8; } }
    s.update(dt); }
  for (const q of s.log) { T.durak++; if (q.missed) T.atlandi++; else { const e = Math.abs(q.err); T.sapma += e; T.enCok = Math.max(T.enCok, e); } } if (!s.done) { T.bitmedi++; T.ornek.push(`${l.r || l.t}/${d} s=${s.s.toFixed(0)} d=${s.dist.toFixed(1)} v=${s.v.toFixed(2)} ${s.ds} back${s.back}`); } for (const p of s.pen) { const k = p[0].replace(/^.* atlandı/, 'atlandı').replace(/\d+/, 'N'); T.ceza[k] = (T.ceza[k] || 0) + 1; }
}
for (const [k, T] of Object.entries(R)) { T.sapma = +(T.sapma / Math.max(1, T.durak - T.atlandi)).toFixed(2); T.enCok = +T.enCok.toFixed(1); T.ornek = T.ornek.slice(0, 4); console.log(k, JSON.stringify(T)); }
