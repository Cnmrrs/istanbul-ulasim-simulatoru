# /// script
# requires-python = ">=3.10"
# dependencies = ["edge-tts>=7.2,<8", "imageio-ffmpeg>=0.6,<1", "numpy"]
# ///
"""Anons kayıtlarını üretir: uv run tools/build-anons.py <list-anons çıktısı> <ara klasör> [ek]
"ek" yalnız eksik kayıtları üretip var olan dosyaların sonuna ekler.
Durak adları Microsoft Edge'in ses servisinde seslendirilir (internet gerekir), kesilir, ses düzeyi eşitlenir, data/anons-*.bin.json olur."""
import asyncio, base64, concurrent.futures as cf, hashlib, json, re, subprocess, sys, unicodedata
from pathlib import Path
import edge_tts, imageio_ffmpeg, numpy as np
FF, SR, VOICE = imageio_ffmpeg.get_ffmpeg_exe(), 24000, "tr-TR-EmelNeural"
SOZ = {"#gi": "Gelecek istasyon,", "#gd": "Gelecek durak,", "#gk": "Gelecek iskele,", "#si": "Son istasyon,", "#sd": "Son durak,", "#sk": "Son iskele,", "#yon": "yönüne hoş geldiniz.", "#akt": "hattına aktarma yapabilirsiniz.", "#aktc": "hatlarına aktarma yapabilirsiniz.",
       "#esya": "Lütfen eşyalarınızı unutmayınız.", "#depo": "Depodan çıkış yapılıyor.", "#ilk": "İlk istasyon,", "#bitti": "Sefer sona erdi. Araç depoya çekilecektir."}
B1 = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"]; B10 = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"]
def say(n):
    o = []
    if n >= 1000: o += ([] if n < 2000 else [say(n // 1000)]) + ["bin"]; n %= 1000
    if n >= 100: o += ([] if n < 200 else [B1[n // 100]]) + ["yüz"]; n %= 100
    return " ".join(x for x in o + [B10[n // 10], B1[n % 10]] if x) or "sıfır"
SIRA = {"bir": "birinci", "iki": "ikinci", "üç": "üçüncü", "dört": "dördüncü", "beş": "beşinci", "altı": "altıncı", "yedi": "yedinci", "sekiz": "sekizinci", "dokuz": "dokuzuncu", "on": "onuncu", "yirmi": "yirminci", "otuz": "otuzuncu", "kırk": "kırkıncı", "elli": "ellinci", "altmış": "altmışıncı", "yetmiş": "yetmişinci", "seksen": "sekseninci", "doksan": "doksanıncı", "yüz": "yüzüncü", "bin": "bininci"}
def sira(n): w = say(n).split(); w[-1] = SIRA[w[-1]]; return " ".join(w)
HARF = dict(zip("ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ", "a be ce çe de e fe ge yumuşakge he ı i je ke le me ne o ö pe re se şe te u ü ve ye ze".split()))
HECE = "İTÜ YTÜ MSÜ GTÜ İETT PTT TRT SGK TCDD YHT DTM FSM AVM OSB İBB İMKB TFF RTE TM İGS DES".split()
AC = {"İHL": "İmam Hatip Lisesi", "İÖO": "İlköğretim Okulu", "İÖOKL": "İlköğretim Okulu", "İÜ": "İstanbul Üniversitesi", "İÜC": "İstanbul Üniversitesi Cerrahpaşa", "TED": "Ted", "TEV": "Tev", "SG": "se ge"}
KIS = [("Prof.", "Profesör "), ("Doç.", "Doçent "), ("Dr.", "Doktor "), ("Hz.", "Hazreti "), ("Üniv.", "Üniversitesi "), ("Fak.", "Fakültesi "), ("Mah.", "Mahallesi "), ("And.", "Anadolu "), ("A.Ş.", "Anonim Şirketi "), ("A.Ö.Y.", "a ö ye ")]
kucuk = lambda s: s.replace("I", "ı").replace("İ", "i").lower()
def oku(n):
    n = unicodedata.normalize("NFC", n).replace("\u0307", "").split(";")[0]
    for a, b in KIS: n = n.replace(a, b)
    n = re.sub(r"Prof\b", "Profesör", n); n = re.sub(r"(\d+)\.\s*(?=\w)", lambda m: sira(int(m[1])) + " ", n); n = re.sub(r"\bE-?(\d)", lambda m: "e " + say(int(m[1])), n)
    n = re.sub(r"\s*[/()—–]\s*|\s+-\s*|\s*-\s+", ", ", n); n = re.sub(r"(?<=\w)-(?=\w)", ", ", n)
    def w(m):
        x = m[0]
        if x in ('İtü', 'Ytü', 'İbb', 'İett', 'Ptt', 'Trt', 'Sgk', 'Gtü', 'Avm', 'Fsm', 'İmkb', 'Tcdd', 'Osb', 'Yht'): x = x.replace('i', 'İ').upper()
        if x in AC: return AC[x]
        if x in HECE or re.fullmatch(r"[A-Z]{1,2}", x) and len(x) == 2: return " ".join(HARF.get(c, c) for c in x)
        k = re.fullmatch(r"([A-ZÇĞİÖŞÜ]{1,2})(\d+)([A-ZŞ]*)", x) or re.fullmatch(r"()(\d+)([A-ZŞ]*)", x)
        if k: return " ".join([HARF.get(c, c) for c in k[1]] + [say(int(k[2]))] + [HARF.get(c, c) for c in k[3]])
        return x[0] + kucuk(x[1:]) if len(x) > 2 and x.isupper() else x
    n = re.sub(r"\w+", w, n).replace(".", " "); n = re.sub(r"\s+", " ", n); return re.sub(r"(\s*,\s*)+", ", ", n).strip(" ,;")
async def tts(metinler, yol):
    for dene in range(5):
        try:
            b, k = b"", []
            async for p in edge_tts.Communicate("\n\n".join(metinler), VOICE, rate="-5%", boundary="SentenceBoundary").stream():
                if p["type"] == "audio": b += p["data"]
                else: k.append([p["offset"] / 1e7, p["duration"] / 1e7])
            if b: yol.with_suffix(".mp3").write_bytes(b); yol.with_suffix(".json").write_text(json.dumps(k)); return k
        except Exception as e: hata = e
        await asyncio.sleep(2 + dene * 4)
    raise RuntimeError(f"ses gelmedi: {metinler[:2]} {hata if 'hata' in locals() else ''}")
async def main():
    d, ara = json.load(open(sys.argv[1], encoding="utf-8")), Path(sys.argv[2]); ara.mkdir(parents=True, exist_ok=True)
    nok = lambda t: t if t[-1] in ".," else t + "."
    paket = {"ray": {**SOZ, **{"@" + r: nok(oku(r)).rstrip(".") + "," for r in d["refs"]}, **{n: nok(oku(n)) for n in d["rail"]}}, "bus": {n: nok(oku(n)) for n in d["bus"]}}
    ek = len(sys.argv) > 3 and sys.argv[3] == "ek"; eski = {ad: json.loads(Path(f"data/anons-{ad}.json").read_text(encoding="utf-8")) if ek else {"i": {}, "b": ""} for ad in paket}
    paket = {ad: {k: m for k, m in p.items() if k not in eski[ad]["i"]} for ad, p in paket.items()}
    (ara / "okunus.txt").write_text("\n".join(f"{k} => {v}" for p in paket.values() for k, v in p.items()), encoding="utf-8")
    metin = list(dict.fromkeys(v for p in paket.values() for v in p.values())); tek = [m for m in metin if m.count(".") > 1]; cok = [m for m in metin if m not in set(tek)]
    grup = [cok[i:i + 16] for i in range(0, len(cok), 16)] + [[m] for m in tek]; sem, klip, tekrar = asyncio.Semaphore(16), {}, []
    async def is_(g, son=False):
        yol = ara / hashlib.sha1(json.dumps([VOICE, g]).encode()).hexdigest()[:16]
        async with sem: k = json.loads(yol.with_suffix(".json").read_text()) if yol.with_suffix(".json").exists() else await tts(g, yol)
        if len(k) != len(g) and len(g) > 1: tekrar.extend(g); return
        x = np.frombuffer(await asyncio.to_thread(lambda: subprocess.run([FF, "-v", "error", "-i", str(yol.with_suffix(".mp3")), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout), np.float32)
        for m, (a, u) in zip(g, k if len(g) > 1 else [[0, len(x) / SR]]): klip[m] = x[max(0, int((a - .06) * SR)):int((a + u) * SR)]
    await asyncio.gather(*[is_(g) for g in grup]); print("toplu", len(klip), "tek tek", len(tekrar), flush=True); await asyncio.gather(*[is_([m]) for m in tekrar])
    def isle(m):
        x = klip[m]; h = 240; e = np.sqrt(np.convolve(x * x, np.ones(h) / h, "same")); on = np.flatnonzero(e > max(.004, e.max() * .02))
        if not len(on): return m, None, 0
        x = x[max(0, on[0] - 480):on[-1] + 1400].copy(); r = np.sqrt((x[np.abs(x) > .01] ** 2).mean()); x *= min(.16 / r, .95 / np.abs(x).max()); n = min(700, len(x) // 4); x[-n:] *= np.linspace(1, 0, n); x[:200] *= np.linspace(0, 1, 200)
        return m, x.astype(np.float32), len(x) / SR
    # CBR 24 kbit/s, 24 kHz: her MP3 çerçevesi tam 576 örnek ve 72 bayt. Kayıtlar tek seferde sıkıştırılıp çerçeve sınırından bölünür.
    def sikistir(L):
        P = [np.concatenate([x, np.zeros(-len(x) % 576 + 1728, np.float32)]) for _, x, _ in L]
        b = subprocess.run([FF, "-v", "error", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-", "-c:a", "libmp3lame", "-b:a", "24k", "-reservoir", "0", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"], input=np.concatenate(P).tobytes(), capture_output=True).stdout
        assert all(b[q] == 255 for q in range(0, len(b) - 71, 72)), "çerçeve boyu beklenenden farklı"; o, a = [], 0
        for (m, _, s), x in zip(L, P): n = len(x) // 576 * 72; o.append((m, b[a:a + n], s)); a += n
        return o
    with cf.ThreadPoolExecutor(8) as ex:
        H = [isle(m) for m in metin]; S = {m: (b"", 0) for m, x, _ in H if x is None}; H = [h for h in H if h[1] is not None]
        for o in ex.map(sikistir, [H[i:i + 400] for i in range(0, len(H), 400)]): S.update({m: (b, s) for m, b, s in o})
    bos = [m for m in metin if not S[m][0]]; print("boş", bos); sure = sorted((S[m][1] / len(m), S[m][1], m) for m in metin); print("harf başına en kısa", sure[:6]); print("en uzun", sure[-6:])
    for ad, p in paket.items():
        if ek and not p: continue
        ix, blob, yer = eski[ad]["i"], base64.b64decode(eski[ad]["b"]), {}
        for k, m in p.items():
            if not S[m][0]: continue
            if m not in yer: yer[m] = [len(blob), len(S[m][0])]; blob += S[m][0]
            ix[k] = yer[m]
        Path(f"data/anons-{ad}.json").write_text(json.dumps({"i": ix, "b": base64.b64encode(blob).decode()}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"); print(ad, len(ix), "kayıt", round(len(blob) / 1e6, 2), "MB")
asyncio.run(main())
