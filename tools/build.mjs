// Her şeyi tek bir index.html içine paketler (çift tıklayınca da çalışır).
import { build } from 'esbuild'; import fs from 'fs';
const js = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, loader: { '.gz': 'base64' }, legalComments: 'eof' });
const css = await build({ entryPoints: ['src/style.css'], bundle: true, minify: true, write: false, loader: { '.woff2': 'dataurl' } });
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css.outputFiles[0].text).replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', html); console.log('dist/index.html', (html.length / 1e6).toFixed(2) + ' MB');

if (fs.existsSync('data/anons-bus.json')) { const b = 'window.__anonsBus=' + fs.readFileSync('data/anons-bus.json', 'utf8') + ';'; fs.writeFileSync('dist/anons-otobus.js', b); console.log('dist/anons-otobus.js', (b.length / 1e6).toFixed(2) + ' MB'); } // otobüs durak anonsları, index.html'in yanında durmalı
fs.copyFileSync('tools/canli-trafik.bat', 'dist/Canli-trafikle-baslat.bat');
