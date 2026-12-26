import { net } from './data.js';
// w: hava, l: şiddeti, h: saat, m: değiştiriciler (brake fren gücü, weak çekiş zayıf, cap hız tavanı), late: başta gecikme
export const MISSIONS = [
  { id: 'ilksefer', r: 'M3', t: 'Günün ilk treni', a: 'Bakırköy Sahil', b: 'Yıldıztepe', w: 'clear', h: 6, d: 1, x: 'Treni depodan çıkar. Makasları kendi yoluna çevir, sinyal açılınca Bakırköy Sahil peronuna yanaş.' },
  { id: 'tekhat', r: 'M1A', t: 'Tek hat çalışması', a: 'Otogar', b: 'Bakırköy', w: 'clear', h: 14, k2: 1, x: 'Hattın bir bölümü bakımda. Makasla karşı hatta geç, çalışmanın yanından dolaşıp kendi hattına dön.' },
  { id: 'paydos', r: 'T4', t: 'Son tramvay depoya', a: 'KİPTAŞ', b: 'Mescid-i Selam', w: 'rain', l: 1, h: 23.6, d: 2, x: 'Son durakta yolcuları indir, kapıları kapat ve tramvayı istenen depo yoluna çek.' },
  { id: 'direksiyon', r: '22', t: 'Sahil yolu', a: 'Ortaköy', b: 'Rumeli Hisarı', w: 'clear', l: 2, h: 17.5, x: 'Direksiyon sende. Boğaz kıyısında şeridini koru, duraklarda kaldırıma yanaş.' },
  { id: 'firtina', r: '34', t: 'Fırtına', a: 'Cevizlibağ', b: 'Mecidiyeköy', w: 'rain', l: 3, h: 19.5, x: 'Şiddetli yağmur, şimşek ve kaygan yol. Fren mesafen uzadı, erken yavaşla.' },
  { id: 'm12', r: 'M12', t: 'Yeni hattın ilk günleri', a: '60.Yıl Parkı', b: 'Finans Merkezi', w: 'clear', h: 8, x: 'Aralık 2026’da açılan M12’de Göztepe’den Ataşehir’e yolcu taşı. Her durakta tarifeye uy.' },
  { id: 'bogaz', r: '34Z', t: 'Kıtaları bağla', a: 'Söğütlüçeşme', b: 'Zincirlikuyu', w: 'clear', h: 18.4, x: 'Akşam zirvesinde metrobüsle 15 Temmuz Şehitler Köprüsü’nden geç.' },
  { id: 'marmaray', r: 'B1', t: 'Denizin altından', a: 'Söğütlüçeşme', b: 'Yenikapı', w: 'clear', h: 13, x: 'Marmaray’ı Anadolu’dan Avrupa’ya, Boğaz’ın altındaki tünelden geçir.' },
  { id: 'yht', r: 'YHT', k: 'yht', t: 'Hızlı trenle Ankara', a: 'Eskişehir', b: 'Polatlı', w: 'clear', h: 10, x: 'Bozkırda 250 km/sa hıza çık. Fren mesafen 6 km’yi bulur, istasyona erken hazırlan.' },
  { id: 'fren', r: 'M4', t: 'Zayıf fren', a: 'Kozyatağı', b: 'Maltepe', w: 'clear', h: 15, m: { brake: .6 }, x: 'Trenin fren gücü %60’a düştü. Erken fren yap, durma noktasını kaçırma.' },
  { id: 'kar', r: 'T2', t: 'Beyoğlu’nda kar', a: 'Tünel', b: 'Taksim', w: 'snow', h: 17.8, x: 'İstiklal Caddesi beyaza büründü. Nostaljik tramvayı Taksim’e çıkar.' },
  { id: 'sis', r: '', t: 'Sisli Boğaz', a: 'Üsküdar', b: 'Beşiktaş', w: 'fog', l: 3, h: 7.2, k: 'ferry', x: 'Görüş çok düşük. Vapuru Üsküdar’dan Beşiktaş iskelesine yanaştır.' },
  { id: 'tarihi', r: 'T1', t: 'Tarihî yarımada', a: 'Kabataş', b: 'Sultanahmet', w: 'clear', h: 9.5, x: 'Galata Köprüsü’nü geç, dar sokaklarda ışıklara dikkat et.' },
  { id: 'gece', r: 'M2', t: 'Gece metrosu', a: 'Yenikapı', b: 'Taksim', w: 'rain', h: 23.5, x: 'Yağmurlu bir gece Haliç Metro Köprüsü’nden geçip Taksim’e ulaş.' },
  { id: 'havalimani', r: 'M11', t: 'Uçağa yetiş', a: 'Kağıthane', b: 'İstanbul Havalimanı', w: 'clear', h: 6, x: 'Türkiye’nin en hızlı metrosunda 120 km/sa hıza çık.' },
  { id: 'tunel', r: 'F2', t: '1875’ten beri', a: 'Karaköy', b: 'Beyoğlu', w: 'clear', h: 11, x: 'Dünyanın ikinci en eski metrosu Tünel’i yukarı çek.' },
  { id: 'loti', r: 'TF2', t: 'Piyer Loti', a: 'Eyüp', b: 'Piyer Loti', w: 'clear', h: 18.6, x: 'Gün batımında kabini Haliç manzarasına çıkar.' },
  { id: 'e5', r: '34G', t: 'E-5 maratonu', a: 'Avcılar Merkez', b: 'Cevizlibağ', w: 'rain', h: 8, x: 'Sabah zirvesi ve yağmur. Dolu araçla konforu koru.' },
];
export function resolve(m) { const nm = s => s.toLocaleLowerCase('tr'); for (const l of net.lines) { if (m.k ? l.k !== m.k : l.r !== m.r) continue; for (let d = 0; d < l.v.length; d++) { const s = l.v[d].s.map(nm), a = s.findIndex(q => q.startsWith(nm(m.a)) || q.includes(nm(m.a))), b = s.findIndex((q, i) => i > a && (q.startsWith(nm(m.b)) || q.includes(nm(m.b)))); if (a >= 0 && b > a) return { line: l, dir: d, from: a, to: b }; } } return null; }
