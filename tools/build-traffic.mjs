// İBB trafik endeksinin son 60 gününden haftanın günü × saat ortalamasını çıkarır (data/trafik.json). İnternet ister.
import fs from 'fs';
const L = await (await fetch('https://api.ibb.gov.tr/tkmservices/api/TrafficData/v1/TrafficIndexHistory/60/H')).json(), S = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => []));
for (const q of L) { const d = new Date(q.TrafficIndexDate + 'Z'); if (q.TrafficIndex >= 0 && q.TrafficIndex <= 100) S[d.getUTCDay()][d.getUTCHours()].push(q.TrafficIndex); }
const gun = S.map(g => g.map(a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null)); if (gun.flat().some(v => v === null)) throw Error('eksik saat var');
fs.writeFileSync('data/trafik.json', JSON.stringify({ son: L[0].TrafficIndexDate.slice(0, 10), gun })); console.log(L.length, 'kayıt'); gun.forEach((g, i) => console.log(i, g.join(' ')));
