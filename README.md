# İstanbul Ulaşım Simülatörü

İstanbul'un metro, Marmaray, tramvay, füniküler, teleferik, metrobüs, otobüs ve vapur hatlarını, bir de İstanbul'da başlayan veya biten YHT hatlarını tarayıcıda 3B sürebileceğin oyun.

## Oynamak

**Tarayıcıda oyna: https://cnmrrs.github.io/istanbul-ulasim-simulatoru/**

Bilgisayarına indirmek için:

1. Yeşil **Code** düğmesinden **Download ZIP** ile indirip klasöre çıkar.
2. `dist/index.html` dosyasına çift tıkla.

Kurulum gerekmez. `dist` klasöründeki dosyalar bir arada durmalıdır. Gerçek binalar, canlı hava ve canlı trafik internet ister; internetsiz de oynanır.

## Neler var

- Gerçek güzergâhlar, duraklar ve yükseklik; sürerken gelen gerçek bina ve sokaklar
- Otobüs, metrobüs ve vapurda direksiyon; raylı sistemlerde makas ve depo
- Canlı veya seçilen hava, gerçek saat, ayarlanabilir trafik, kaza ve yol bakımı
- Kariyer: vardiya, maaş, günün görevi, araç belgesi ve hat açma. Serbest sürüşte bütün hatlar açık
- Yolcu modu: araca bin, yerini seç, camdan bak, istediğin durakta in
- İsteğe bağlı arızalar: kapı, enerji, sinyal, motor ve hasta yolcu
- Hatta göre araç renkleri; Ayasofya, Galata Kulesi, Kız Kulesi, Haydarpaşa gibi simge yapılar
- Gamepad desteği: Xbox, PlayStation ve benzeri kumandalarla sürüş ve menü
- Türkçe durak anonsları
- İstanbul – Ankara, Konya – Karaman ve Sivas YHT hatları

## Geliştirme

```
npm install
npm run build
```

Kodun düzeni, denetimler ve veri kaynakları: [BENIOKU.md](BENIOKU.md)

## Kaynaklar

- Hatlar, duraklar, binalar: © [OpenStreetMap](https://www.openstreetmap.org/copyright) katkıcıları, ODbL. Karolar: OpenFreeMap, © OpenMapTiles
- Yükseklik: Mapzen / AWS Terrain Tiles
- Hava: [Open-Meteo](https://open-meteo.com/), CC BY 4.0. Trafik: İBB
- three.js (MIT), Overpass yazı tipi (SIL OFL)
- Anonslar yapay sestir (Microsoft Edge ses servisi); Metro İstanbul, İETT veya TCDD kaydı değildir

Bu bir hayran projesidir. İBB, Metro İstanbul, İETT, Şehir Hatları veya TCDD ile bağlantısı yoktur.
