// Araç ve altyapı tanımları. Hızlar km/sa, uzunluklar m.
import { livery } from './filo.js';
const base = {
  metro: { vmax: 80, acc: 1.05, brk: 1.15, eb: 1.9, len: 22.2, cars: 4, w: 3.05, h: 3.65, floor: 1.1, eye: 2.45, plat: 130, alat: .95, grade: .045, depth: 20, station: 55, smooth: 22, opp: -3.9, jerk: 1 },
  marmaray: { vmax: 105, acc: .95, brk: 1, eb: 1.7, len: 22.5, cars: 5, w: 3.1, h: 3.85, floor: 1.15, eye: 2.65, plat: 180, alat: 1, grade: .024, depth: 20, station: 60, smooth: 26, opp: -4.2, jerk: .8, cat: 1 },
  yht: { vmax: 250, acc: .52, brk: .8, eb: 1.25, len: 25, cars: 8, w: 2.95, h: 3.9, floor: 1.15, eye: 2.55, plat: 220, alat: 1.35, grade: .025, depth: 20, station: 80, smooth: 26, opp: -4.5, jerk: .6, cat: 1, tunnel: 'arch', pw: .55, drag: .000018, nose: 6.2 },
  tram: { vmax: 50, acc: 1.05, brk: 1.25, eb: 2.6, len: 10, cars: 5, w: 2.65, h: 3.4, floor: .35, eye: 2.1, plat: 58, alat: .8, grade: .075, depth: 9, station: 35, smooth: 9, opp: -3.4, jerk: 1.1, cat: 1 },
  metrobus: { vmax: 80, acc: 1.05, brk: 2, eb: 4.2, len: 9.6, cars: 2, w: 2.55, h: 3.15, floor: .35, eye: 2.05, plat: 70, alat: 1.2, grade: .08, depth: 5, station: 45, smooth: 14, opp: 8.6, jerk: 1.4, road: 1 },
  bus: { vmax: 50, acc: 1.1, brk: 2.4, eb: 5, len: 12, cars: 1, w: 2.55, h: 3.1, floor: .35, eye: 2.0, plat: 16, alat: 1.5, grade: .13, depth: 4, station: 50, smooth: 6.5, opp: -3.5, jerk: 1.6, road: 1 },
  ferry: { vmax: 28, acc: .16, brk: .2, eb: .32, len: 58, cars: 1, w: 12, h: 11, floor: 1.4, eye: 10.2, plat: 60, alat: .16, grade: 0, depth: 0, station: 12, smooth: 55, opp: 0, jerk: .12 },
  funicular: { vmax: 36, acc: .5, brk: .6, eb: 1.8, len: 15, cars: 2, w: 2.8, h: 3.4, floor: .9, eye: 2.4, plat: 40, alat: 3, grade: .32, depth: 14, station: 20, smooth: 12, opp: 0, jerk: .5 },
  aerial: { vmax: 18, acc: .35, brk: .45, eb: 1.2, len: 2.6, cars: 1, w: 2.2, h: 2.4, floor: 0, eye: 1.55, plat: 10, alat: 9, grade: 1.5, depth: 0, station: 8, smooth: 0, opp: 5, jerk: .5 },
};
const per = {
  M1A: { tunnel: 'box', cat: 1, cars: 4 }, M1B: { tunnel: 'box', cat: 1, cars: 4 }, M2: { cars: 8, plat: 184, tunnel: 'arch' },
  M3: { cars: 4, cat: 1, tunnel: 'arch', smooth: 34 }, M4: { cars: 8, plat: 184, tunnel: 'arch', cat: 1 }, M5: { cars: 6, plat: 140 }, M6: { cars: 4, plat: 95 },
  M7: { cars: 8, plat: 184 }, M8: { cars: 4, plat: 95 }, M9: { cars: 4, plat: 95 }, M11: { vmax: 120, cars: 4, cat: 1, depth: 32, smooth: 80 }, M12: { cars: 4, plat: 95, depth: 26 },
  T1: {}, T2: { vmax: 20, cars: 1, len: 9, nost: 1, plat: 12, station: 15, w: 2.2, h: 3.2 }, T3: { vmax: 25, cars: 1, len: 13, nost: 1, plat: 16, station: 18, w: 2.3 },
  T4: { vmax: 60 }, T6: { vmax: 60, cars: 5, plat: 60 }, F3: { vmax: 40 }, F2: { nost: 1, len: 16, cars: 1, vmax: 25 }, B2: { cars: 5 },
  '34': {}, 
};
export function spec(line) { const s = { kind: line.k, tunnel: 'bore', cat: 0, ...base[line.k], ...(per[line.r] || {}) }; s.fleet = livery(line); s.train = s.len * s.cars; s.plat = Math.max(s.plat, s.train + 4); if (line.k === 'bus' && /havaist|havabüs/i.test(line.o || '')) s.vmax = 90; else if (line.k === 'bus' && line.v[0].L / line.v[0].s.length > 1500) s.vmax = 70; return s; }
export const isRail = k => k === 'metro' || k === 'marmaray' || k === 'yht' || k === 'tram' || k === 'funicular';
