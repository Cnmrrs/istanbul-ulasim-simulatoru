# İstanbul Ulaşım Simülatörü

`dist/index.html` oyunun tamamıdır; çift tıklayınca tarayıcıda açılır. İnternetsiz de çalışır; gerçek harita ve canlı trafik internet ister (harita önceden indirilebilir).

## Geliştirme

- `npm install`, sonra `npm run build`: `src/` içindekileri tek dosyaya paketler.
- `node tools/check-tracks.mjs`: bütün güzergâhların geometrisini denetler.
- `node tools/check-drive.mjs 6 "" 0`: hatları otomatik sürüşle baştan sona sürer. Otobüsler 6 parçaya bölünür, son sayı parçadır (0-5).
- `node tools/check-drive.mjs 1 M4/0`: tek hattı izler.
- `node tools/check-steer.mjs 20 0`: otobüs, metrobüs ve vapuru klavyeyle süren bir sürücüyü dener (`HELP=1` şerit yardımıyla).

- `WX=snow:3 node tools/check-drive.mjs 24 "" 0`: aynı denetimi yoğun karda yapar. `WX=rnd` yol tutuşunu yolculuk boyunca değiştirir.
- `node tools/check-buildings.mjs 60 0`: yola taşan bina, uzak siluet ve ağaç arar.
- `node tools/check-stop.mjs yardim 60 0`: durma yardımını, `kacir` ise durağı geçip geri gelmeyi bütün taşıtlarda dener (`WX=snow:3` kaygan zemin).

## Durakta durma

- Durağı biraz geçmek durağı iptal etmez. Yaklaşık 70 m içinde durup fren tuşuna basınca taşıt geri gelir ve durakta kendiliğinden durur. Geri gelinen durak daha az puan getirir.
- Durma yardımı (`F`, sefer ayarları veya üstteki düğme) yalnız durağa fren yapar. Hız sınırı, ışıklar, direksiyon ve kapılar oyuncuda kalır. Çekiş verince o durak için bırakır.

## Hava, ses ve harita

- `src/weather.js`: hava türleri, şiddetleri, rastgele hava ve yol tutuşu. `src/sky.js`: gökyüzü, yağmur, kar, cam damlaları. `src/atmo.js`: ortak gürültü dokusu ve sis.
- `src/audio.js`: araç, yol ve hava sesleri tarayıcıda üretilir.

## Anonslar

- `src/anons.js`: anonsları hazır parçalardan ("Gelecek istasyon," + "Levent.") birleştirir. Raylı sistem, metrobüs ve vapur durakları `index.html` içindedir. Otobüs durakları `dist/anons-otobus.js` dosyasındadır ve bu dosya `index.html` ile aynı klasörde durmalıdır. Eksik kayıtta tarayıcının Türkçe sesi konuşur.
- Ses yapaydır: Microsoft Edge ses servisi, `tr-TR-EmelNeural`. Metro İstanbul veya İETT kaydı değildir. Oyunu yayımlamadan önce bu servisin kullanım koşullarına bakılmalıdır.
- Kendi kayıtların: Ayarlar > Kendi anons kayıtların. Dosya adı durak adıdır (`Levent.mp3`).
- Yeniden üretmek için: `node tools/list-anons.mjs anons.json`, sonra `uv run tools/build-anons.py anons.json <ara klasör>` (internet gerekir), sonra `node tools/build.mjs`.
- `src/map.js`: menü haritası. Denizin rengi kıyıya uzaklığa göredir, gerçek derinlik verisi değildir.

## Direksiyon, makas ve depo

- `src/steer.js` direksiyon ve dümeni, `src/points.js` makasları ve depoları, `src/yard.js` bunların çizimini içerir.
- Depoların yeri ve yol düzeni ile tek hat çalışmaları oyun için üretilmiştir; gerçek depo planları değildir.

## Veri ve lisanslar

- Hatlar, duraklar, kıyı ve bina yoğunluğu: © OpenStreetMap katkıcıları, ODbL.
- Yükseklik: Mapzen / AWS Terrain Tiles.
- Vapur durak sıraları: Şehir Hatları tarifesi. Denizdeki rotalar hesaplanmıştır.
- three.js: MIT. Overpass yazı tipi: SIL OFL.

## Gerçek harita

Yüzeydeki hatların çevresi sürüş sırasında OpenFreeMap'ten (OpenStreetMap verisi, ücretsiz, anahtarsız) indirilir: `src/mvt.js` karoyu çözer, `src/osm.js` metreye çevirir ve zemini boyar, `src/world.js` içindeki `realTile` binaları kurar. Haritada yüksekliği olmayan binanın kat sayısı semte göre tahmin edilir. Yola taşan bina en çok 9 m kaydırılır, yetmezse çizilmez. İnternet yoksa hazır şehir kullanılır; Ayarlar > Çevre ile de seçilebilir.

Denetim (internet ister): `node tools/check-map.mjs 34,B1,T1,22`

## Pedallar

Otobüs ve metrobüste W gaz, S fren pedalıdır: basılı tutulunca çalışır, bırakınca araç boşta süzülür (`Sim.pedal`, `Sim.pedals`). Öteki araçlarda W ve S kademeli kumandadır.

## Metrobüs yolu
`data/metrobus.json` her hattın bölümlerini tutar ve OpenStreetMap'ten çıkarılır (`node tools/build-metrobus.mjs`): L soldan gidiş, R sağdan gidiş, M normal trafikle ortak yol. `src/mbus.js` bu bölümlere göre karşı yönün yerini, şeritleri ve yolun enini verir. Beylikdüzü'nden sağdan çıkılır, kısa süre sonra sola geçilir; Zincirlikuyu'dan önce yeniden sağa dönülür; 15 Temmuz Şehitler Köprüsü'nde metrobüs O-1 trafiğine karışır; köprüden sonra yine sola geçilir. Geçiş yerleri viyadüğe denk gelirse en yakın yer seviyesine kaydırılır (en çok birkaç yüz metre). Denetim: `node tools/check-metrobus.mjs`.

## Yüksek hızlı tren

- İstanbul'da başlayan veya biten üç hat: Halkalı–Ankara, Söğütlüçeşme–Karaman (Konya üzerinden), Söğütlüçeşme–Sivas. Yol, hız sınırları ve tüneller OpenStreetMap'ten, yükseklik Mapzen'dendir. Bazı seferler gerçekte her istasyonda durmaz; oyunda hepsinde durulur. Sefer saatleri resmî tarife değildir, trenin hızından hesaplanır.
- `G` tuşu veya "İstasyona yaklaş" düğmesi treni sonraki istasyona 11 km kalaya taşır.
- `node tools/build-yht.mjs <ham veri klasörü>` `data/yht.json.gz` (yol) ve `data/yht-h.bin.gz` (İstanbul dışının yüksekliği) dosyalarını üretir. Harita izdüşümü İstanbul'a göredir; doğuda doğu-batı mesafeleri %2–5 kısa çıkar.
- `Game.rebase`: ekran kartı büyük sayılarda hassasiyet kaybettiği için sahne trenin yanına kaydırılır. Sahneye dünya koordinatıyla nesne eklenir; gölgelendiricide `viewMatrix` yerine `modelViewMatrix` kullanılmalıdır.
- YHT'de depo yoktur, "Şehri indir" yalnız İstanbul'u kapsar.
- Denetim: `node tools/check-yht.mjs`, `node tools/check-drive.mjs 1 "YHT/0,YHT/1" 0`.
- Eksik anonsları eklemek için `uv run tools/build-anons.py anons.json <ara klasör> ek`.

## Telefon

- Dokunmatik cihazda (`MOB`) "Orta" kalite ara tampon kullanmadan doğrudan ekrana çizer (4x kenar yumuşatma, ışıma yok). `Game.adapt` çözünürlüğü kare süresine göre 1,1–2,25 kat arasında ayarlar.
- Yeni `ShaderMaterial` eklerken `src/sky.js` içindeki `shaderMat` kullanılmalıdır; yoksa telefonda renkler koyu çıkar.
- Düğmelerin düzeni `src/style.css` sonundaki `.tch` bölümündedir.

## Gerçek saat

Saat "Şimdi" iken oyun bilgisayarın saatini kullanır (`nowH`, `Game.clock`); güneş İstanbul için tarihe göre hesaplanır (`sunAt`). Hazır saatlerde (Sabah, Öğle, Akşam, Gece) saat seferle birlikte ilerler.

## Şehri indirme

`src/store.js` harita karolarını tarayıcının IndexedDB'sine sıkıştırarak yazar: Ayarlar > Şehri indir (iki yaka) veya hat sayfasındaki "Bu hattın haritası". OpenFreeMap kuralı: bir indirme en çok 3000 karo ve 50 MB, en çok 4 eşzamanlı istek.

## Canlı hava

"Canlı" seçilince hava, hat boyunca altı noktadan Open-Meteo'dan (anahtarsız, CC BY 4.0, ticari olmayan kullanım ücretsiz) alınır ve 10 dakikada bir yenilenir. Yalnız hattın koordinatları gönderilir. Aracın yakınındaki nokta geçerlidir. "Yolda" satırı her hava için ayrı seçilir: gerçekle değişsin, rastgele değişsin, aynı kalsın. İnternet yoksa rastgele hava kullanılır. Hava ve trafik sürüş sırasında duraklatma menüsünden de değişir. Görevlerde hava sabittir.

## Trafik

`src/traffic.js` yoğunluğu sırayla şuralardan alır:

1. TomTom (isteğe bağlı, oyuncunun ücretsiz anahtarıyla): yol yol canlı hız.
2. İBB canlı trafik endeksi, yaka yaka. İBB tarayıcıdan okumaya izin vermediği için `dist/Canli-trafikle-baslat.bat` veriyi `trafik.js` dosyasına yazıp oyunu açar; 90 dakikadan eski dosya kullanılmaz.
3. `data/trafik.json`: İBB endeksinin son 60 gününden gün ve saat ortalaması. Yenilemek için `node tools/build-traffic.mjs`, sonra derle.

2 ve 3 şehir geneli tek sayıdır; yollara dağılımı semt yoğunluğuna göre tahmindir. Google Maps trafiği kullanılmaz: koşulları verinin dışarı alınmasını ve başka haritayla kullanılmasını yasaklar. Trafikte geçen süre tarifeye gecikme yazılmaz.

Denetim: `node tools/check-traffic.mjs 130 0 18` (her kaçıncı hat, parça, saat), `node tools/check-flow.mjs`.

"Elle ayarla" ile yoğunluk 0–100 arasında seçilir; bu durumda canlı ve ortalama veriler kullanılmaz.

## Yol olayları

`src/events.js`: kaza, arızalı araç ve yol bakımı. Yerleri sefer başında rastgele seçilir (Kapalı, Nadiren, Sık). Otobüste yol daralır ve sınır 30 km/sa olur, soldan geçilir; metrobüste yalnız yandaki araç yolunda olur. Durak, ışık, köprü, tünel ve keskin viraj yakınına konmaz. Raylı hatlarda yalnız ray bakımı vardır.

Denetim: `OLAY=2 node tools/check-traffic.mjs 360 0 13`, `HELP=1 OLAY=2 node tools/check-steer.mjs 130 0`; elle yoğunluk için `YOG=95`.

## Boğaz köprüleri

Ölçüler `src/data.js` içindeki `SPANS` listesinde: orta açıklık, kule boyu, tabla kotu, arka halat boyu. `src/track.js` tablayı orta açıklıkta sabit tutar ve iki yanda en çok %4,5 eğimle araziye indirir; `src/landmarks.js` tabla, kule, halat ve ankrajı çizer. Köprüden geçen haritadaki yol yere ikinci kez boyanmaz (`dropRoad`). `node tools/check-bridges.mjs` köprüden geçen bütün hatların kotunu ve eğimini denetler.

## Araçlar, insanlar ve cepheler

- `src/cars.js`: dokuz araç tipi (sedan, hatchback, SUV, taksi, panelvan, dolmuş, kamyon, otobüs, motosikletli kurye). Gövde yan profilden örülür, uzaktaki araç sade modele geçer. Fren, sinyal, far ve teker dönüşü örnek başına verilir.
- `src/traffic.js`: takip mesafesi aracın boyuna göredir; yavaşlayan araç boş şeride sinyal vererek geçer, kamyon ve otobüs sol şeride pek girmez.
- `src/world.js` `parkCars`: gerçek haritadaki ara sokaklarda kaldırım kenarına park etmiş araçlar. `dress` ve `roofTop`: yola yakın binalarda balkon, klima, tente, baca, su deposu.
- `src/people.js`: eklemli insan modeli; yürüyüş, telefona bakma, şemsiye tutma gölgelendiricide hesaplanır.
- `src/textures.js`: sekiz cephe ve on altı dükkân. Yanan pencereyi ve perdeyi `src/mesh.js` bina bina seçer.

## Şehir ve araç modelleri

- `src/flora.js`: ağaç türleri, çalı ve ot; hepsi tek seferde çizilir, rüzgârda sallanır.
- `src/simge.js` ortak yapı parçalarını, `src/landmarks.js` simge yapıların yerlerini ve ölçülerini tutar. Biçimler sadeleştirilmiştir. Yeni yapı eklerken yerini `OTHER` listesine de yaz; yoksa üstüne sıradan bina gelir.
- `src/filo.js`: hattın araç rengi, burnu ve kapı düzeni (`FILO`). Listede olmayan hat, türünün genel aracını kullanır. Marka ve işletme logosu kullanılmaz.

## Yolcu modu

- `src/salon.js`: pencereleri açık iç mekân, koltuklar, hat şeması ve sonraki durak levhası, yer değiştiren yolcular. İç mekân yalnız istendiğinde kurulur.
- "Sürüş: Yolcu" seçilince araç otomatik gider. Koltuk düğmesi (`C`) yer değiştirir, "Burada in" kapılar açıkken yolculuğu bitirir. Elle sürerken de `4` ile içeriye bakılır.

## Arızalar

`src/ariza.js`: kapı, enerji, sinyal, motor arızası ve hasta yolcu. Varsayılan kapalıdır; sefer sayfasındaki "Arıza" satırından açılır. Ekrandaki kart ne yapılacağını söyler (`Q` ya da karttaki düğme). Arızada geçen süre gecikme sayılmaz, otomatik sürüş arızayı kendi giderir. Görevlerde arıza yoktur.

Denetim: `node tools/check-ariza.mjs 60 0/3` (parça 0–2 aynı anda çalıştırılabilir).

## Kariyer

`src/kariyer.js`: üç seferlik vardiya, her gün değişen görev, maaş, kıdem, araç belgesi ve hat açma. Ücretler `ARAC`, kıdemler `LV` tablosundadır. Kayıt tarayıcıda `istsim.kar` adıyla durur. Serbest sürüşü etkilemez, orada bütün hatlar açıktır. Otomatik sürülen süre maaşı düşürür.

## Gamepad

`src/pad.js`: tarayıcının Gamepad arayüzünü okur; sürüş, bakış ve menü gezinme buradadır. Tuş listesi `padKeys`, düğme adları `N` tablosundadır (Xbox, PlayStation, Nintendo). Karayolunda tetikler gaz ve freni 0–1 arasında verir (`sim.ped`), çubuk `st.cmd` değerini ayarlar. Raylı hatta tetikler çekiş kademesidir, çubuk makası çevirir.

Tarayıcı gamepad'i ancak bir düğmesine basılınca gösterir. "standard" eşlemesi olmayan eski kumandalarda düğme yerleri farklı olabilir. Titreşim Ayarlar'dan kapatılır.
