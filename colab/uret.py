"""agent_atolyesi.ipynb dosyasını üretir: python3 colab/uret.py"""
import json
from pathlib import Path

H = []
def md(s): H.append(("markdown", s))
def kod(s): H.append(("code", s))

md('''# İTÜ Agentic AI Workshop: Agent Atölyesi

İTÜ Yapay Zeka Kulübü, 24 Aralık 2026. Baha Kırbaşoğlu

Bu sayfada bir agent'ı sıfırdan yazıyoruz. Dört parçası var: **model, araçlar, döngü ve insan onayı**.

1. Önce **Dosya > Drive'a kopya kaydet** de. Değişikliklerin senin kopyanda kalır.
2. Hücreleri sırayla çalıştır: hücreye tıkla, **Shift + Enter**.
3. Bir yeri bozarsan **Çalışma zamanı > Oturumu yeniden başlat** de ve baştan çalıştır.

Bütün veriler uydurmadır. Kişisel ya da gizli bilgi yazma.''')

md('''## 1. Modeli bağla

`SAGLAYICI` satırını seç:

- `"demo"`: anahtar gerekmez, cevaplar kayıtlıdır. Buradan başla.
- `"workshop"`: sahnede gösterilen adresi ve oda kodunu ister.
- `"gemini"`: kendi ücretsiz anahtarını ister ([aistudio.google.com/apikey](https://aistudio.google.com/apikey)).''')
kod('''SAGLAYICI = "demo"  # "demo", "workshop" ya da "gemini"
WORKSHOP_ADRESI = "https://itu-agentic-workshop.greenstone-88e642e0.westeurope.azurecontainerapps.io"  # değişirse sahnedeki adresi yaz

import getpass, inspect, json, time
import requests

if SAGLAYICI == "gemini":
    ADRES, MODEL = "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.5-flash-lite"
    ANAHTAR = getpass.getpass("Gemini anahtarın: ").strip()
elif SAGLAYICI == "workshop":
    assert WORKSHOP_ADRESI.startswith("http"), "Önce WORKSHOP_ADRESI satırına sahnedeki adresi yaz."
    ADRES, MODEL = WORKSHOP_ADRESI.rstrip("/") + "/v1", "workshop"
    ANAHTAR = getpass.getpass("Oda kodu: ").strip()
else:
    ADRES = MODEL = ANAHTAR = None
print("Hazır:", SAGLAYICI)''')

md('''## 2. Modele soru sor

Model bir metin alır, bir metin döndürür. Aşağıdaki `modele_sor` bunu yapan tek fonksiyon. `araclar` kısmını birazdan kullanacağız.''')
kod('''def modele_sor(mesajlar, araclar=None):
    """Konuşmayı modele gönderir, modelin cevabını döndürür."""
    if SAGLAYICI == "demo":
        return demo_model(mesajlar, araclar or [])
    istek = {"model": MODEL, "messages": mesajlar}
    if araclar:
        istek["tools"] = araclar
    for deneme in range(4):
        c = requests.post(ADRES + "/chat/completions", json=istek, timeout=100,
                          headers={"Authorization": "Bearer " + ANAHTAR})
        if c.status_code == 429 and deneme < 3:
            sure = min(60, int(float(c.headers.get("retry-after", 20))) + 1)
            print(f"Model yoğun, {sure} saniye bekliyorum.")
            time.sleep(sure)
            continue
        break
    if not c.ok:
        ipucu = {400: "Anahtarı ya da mesajları kontrol et.", 401: "Anahtar ya da oda kodu yanlış.", 403: "Erişim kapalı.",
                 422: "Güvenlik filtresi durdurdu, metni değiştir.",
                 429: "Kullanım sınırı doldu."}.get(c.status_code, "Biraz sonra tekrar dene.")
        raise RuntimeError(f"Model cevap vermedi ({c.status_code}). {ipucu} Olmazsa SAGLAYICI = 'demo' yap.")
    return c.json()["choices"][0]["message"]


def demo_model(mesajlar, araclar):
    """Anahtarsız denemeler için kayıtlı model. Yalnızca bu sayfadaki hazır görevleri bilir."""
    adlar = [a["function"]["name"] for a in araclar]
    sonuclar = {}
    for m in mesajlar:
        for c in m.get("tool_calls") or []:
            yanit = next((x for x in mesajlar if x.get("tool_call_id") == c["id"]), None)
            if yanit:
                sonuclar[c["function"]["name"]] = json.loads(yanit["content"])
    gorev = next((m["content"] for m in mesajlar if m["role"] == "user"), "")

    def cagir(ad, **arg):
        return {"role": "assistant", "content": None, "tool_calls": [
            {"id": f"demo-{len(mesajlar)}", "type": "function", "function": {"name": ad, "arguments": json.dumps(arg, ensure_ascii=False)}}]}

    def yaz(metin):
        return {"role": "assistant", "content": metin}

    if "kontrol et" in gorev.lower():
        return yaz("SORUN: Cevapta yükleme tarihi yok." if "tarih" not in gorev.lower().split("cevap:")[-1] else "UYGUN")
    if "8 palet" not in gorev:
        return yaz("Demo modu bu görevi bilmiyor. Kendi görevin için SAGLAYICI satırını değiştir.")
    if "mesafe_bul" not in adlar:
        return yaz("İstanbul - Ankara arası 8 palet için kesin bir fiyat veremem, çünkü şirketinin tarifesini bilmiyorum.")
    if "mesafe_bul" not in sonuclar:
        return cagir("mesafe_bul", nereden="İstanbul", nereye="Ankara")
    if "fiyat_hesapla" in adlar and "fiyat_hesapla" not in sonuclar:
        return cagir("fiyat_hesapla", km=sonuclar["mesafe_bul"]["km"], palet=8)
    if "siparis_ac" in adlar and "siparis_ac" not in sonuclar:
        return cagir("siparis_ac", nereden="İstanbul", nereye="Ankara", palet=8, tutar_tl=sonuclar["fiyat_hesapla"]["tutar_tl"])
    if sonuclar.get("siparis_ac", {}).get("reddedildi"):
        return yaz("Onay verilmediği için siparişi açmadım.")
    if "fiyat_hesapla" not in sonuclar:
        return yaz(f"Mesafe {sonuclar['mesafe_bul']['km']} km. Fiyat aracım olmadığı için tutar veremiyorum.")
    tutar = sonuclar["fiyat_hesapla"]["tutar_tl"]
    no = sonuclar.get("siparis_ac", {}).get("siparis_no")
    return yaz(f"Siparişin açıldı: {no}. Tutar {tutar} TL." if no else f"8 palet için tutar {tutar} TL.")


GOREV = "İstanbul'dan Ankara'ya 8 palet göndereceğim. Fiyatı söyle ve siparişi aç."
print(modele_sor([{"role": "user", "content": GOREV}])["content"])''')
md('''Model şirketin fiyat tarifesini bilmiyor ve sipariş açamıyor. Bunun için **araç** eklememiz gerekiyor.''')

md('''## 3. Araçları yaz

Araç, bir Python fonksiyonudur. `@arac` satırı onu modelin görebileceği listeye ekler. Model fonksiyonun içini görmez; **adını, açıklamasını ve parametrelerini** görür. Bu yüzden açıklama açık ve doğru olmalı.''')
kod('''ARACLAR = {}
TIPLER = {int: "integer", float: "number", str: "string", bool: "boolean"}


def arac(onay=False):
    """Bir fonksiyonu agent'ın aracı yapar. onay=True ise çalışmadan önce insana sorulur."""
    def ekle(f):
        p = inspect.signature(f).parameters
        tanim = {"type": "function", "function": {
            "name": f.__name__, "description": inspect.getdoc(f) or f.__name__,
            "parameters": {"type": "object",
                           "properties": {ad: {"type": TIPLER.get(x.annotation, "string")} for ad, x in p.items()},
                           "required": [ad for ad, x in p.items() if x.default is inspect.Parameter.empty]}}}
        ARACLAR[f.__name__] = {"calistir": f, "tanim": tanim, "onay": onay}
        return f
    return ekle


MESAFELER = {("ankara", "istanbul"): 450, ("istanbul", "izmir"): 480, ("ankara", "izmir"): 590}


@arac()
def mesafe_bul(nereden: str, nereye: str):
    """İki şehir arasındaki karayolu mesafesini km olarak verir. Şehirler: İstanbul, Ankara, İzmir."""
    sade = lambda s: s.replace("İ", "i").replace("I", "i").lower().replace("ı", "i").strip()
    km = MESAFELER.get(tuple(sorted([sade(nereden), sade(nereye)])))
    return {"km": km} if km else {"hata": "Bu hat örnek veride yok."}


@arac()
def fiyat_hesapla(km: float, palet: int):
    """Taşıma fiyatını şirket tarifesine göre TL olarak hesaplar."""
    return {"tutar_tl": round(1500 + km * 2.2 * palet)}


@arac(onay=True)
def siparis_ac(nereden: str, nereye: str, palet: int, tutar_tl: float):
    """Taşıma siparişini sisteme kaydeder. Geri alınamaz."""
    return {"siparis_no": "SIP-1187", "durum": "açıldı"}


print(mesafe_bul("İstanbul", "Ankara"), fiyat_hesapla(450, 8))
print(json.dumps(ARACLAR["fiyat_hesapla"]["tanim"], ensure_ascii=False, indent=2))''')

md('''## 4. Döngüyü kur

Agent döngüsü üç adımdan oluşur:

1. Modele konuşmayı ve araç listesini gönder.
2. Model araç istiyorsa çalıştır, sonucu konuşmaya ekle, başa dön.
3. Araç istemiyorsa iş bitmiştir.

`en_fazla`, döngünün kaç adımda duracağını belirler.''')
kod('''TALIMAT = """Bir lojistik şirketinin sipariş asistanısın. Türkçe ve kısa yaz.
Fiyatı kendin uydurma, araçla hesapla.
Bir araç hata verirse ya da insan onay vermezse bunu açıkça söyle."""


def onay_iste(ad, bilgiler):
    print(f"\\n  ONAY: Agent {ad} aracını çalıştırmak istiyor: {bilgiler}")
    return input("  Onaylıyor musun? (e/h): ").strip().lower().startswith("e")


def agent(gorev, talimat=TALIMAT, araclar=None, en_fazla=8):
    araclar = ARACLAR if araclar is None else araclar
    konusma = [{"role": "system", "content": talimat}, {"role": "user", "content": gorev}]
    for adim in range(1, en_fazla + 1):
        cevap = modele_sor(konusma, [a["tanim"] for a in araclar.values()])
        konusma.append({k: v for k, v in cevap.items() if k in ("role", "content", "tool_calls") and v is not None})
        if not cevap.get("tool_calls"):
            return cevap["content"]
        for istek in cevap["tool_calls"]:
            ad = istek["function"]["name"]
            try:
                bilgiler = json.loads(istek["function"]["arguments"] or "{}")
                if ad not in araclar:
                    sonuc = {"hata": "Böyle bir araç yok."}
                elif araclar[ad]["onay"] and not onay_iste(ad, bilgiler):
                    sonuc = {"reddedildi": True}
                else:
                    sonuc = araclar[ad]["calistir"](**bilgiler)
            except Exception as e:
                bilgiler, sonuc = istek["function"]["arguments"], {"hata": str(e)}
            print(f"{adim}. {ad}({bilgiler}) -> {sonuc}")
            konusma.append({"role": "tool", "tool_call_id": istek["id"], "content": json.dumps(sonuc, ensure_ascii=False)})
    return "Adım sınırına ulaştım, işi bitiremedim."


print("\\nAgent:", agent(GOREV))''')
md('''Hücreyi tekrar çalıştır, onayda **h** yaz ve sonuca bak.''')

md('''## 5. Görevler

### Görev A: talimatı değiştir (kod bilmeden olur)
Aşağıdaki `TALIMATIM` metnini değiştir. Farkı görmek için `workshop` ya da `gemini` gerekir; demo modunda cevap kayıtlıdır.''')
kod('''TALIMATIM = """Bir lojistik şirketinin sipariş asistanısın. Türkçe yaz.
Fiyatı araçla hesapla. Siparişi açmadan önce müşteriye tek cümlelik bir özet yaz."""

print("\\nAgent:", agent(GOREV, talimat=TALIMATIM))''')
md('''### Görev B: yeni bir araç ekle (biraz Python)
Soğutmalı araç isteyen müşteriye tutar %35 fazla yazılıyor. `sogutma_farki` aracını tamamla.

Önce fonksiyonu tek başına dene, sonra agent'a ver.''')
kod('''@arac()
def sogutma_farki(tutar_tl: float):
    """Soğutmalı araç istenirse yeni tutarı hesaplar. Fiyat hesaplandıktan sonra kullanılır."""
    # TODO: tutarın %35 fazlasını hesapla
    return {"tutar_tl": tutar_tl}


print("Beklenen 12771, senin sonucun:", sogutma_farki(9460)["tutar_tl"])''')
md('''<details><summary>Takıldıysan çözüm</summary>

```python
return {"tutar_tl": round(tutar_tl * 1.35)}
```
</details>''')
kod('''if SAGLAYICI == "demo":
    print("Bu görev için canlı model gerekiyor. Aracını yukarıda tek başına denedin, mantığı aynı.")
else:
    print("\\nAgent:", agent("İstanbul'dan Ankara'ya 8 palet süt ürünü, soğutmalı araçla. Fiyatı söyle ve siparişi aç."))''')
md('''### Görev C: ikinci agent'ı bağla (ileri)
Bir agent'ın cevabını ikinci bir agent denetleyebilir. Aşağıdaki denetçi, cevaptaki eksiği buluyor. Bu eksikle ilk agent'ı yeniden çalıştıran döngüyü yaz.''')
kod('''DENETCI = """Müşteriye gidecek cevapları denetlersin.
Cevapta tutar ve yükleme tarihi yoksa 'SORUN:' ile başlayıp eksiği tek cümleyle yaz.
Eksik yoksa yalnızca 'UYGUN' yaz."""


def denetle(cevap):
    return agent(f"Şu cevabı kontrol et.\\nCevap: {cevap}", talimat=DENETCI, araclar={})


print("Denetçi:", denetle("Siparişiniz açıldı, tutar 9420 TL."))

# TODO: denetçi 'SORUN' diyorsa, bulduğu eksiği göreve ekleyip agent'ı en fazla iki kez yeniden çalıştır.''')

md('''## 6. Kendi agent'ın

Bir iş seç, araçlarını yaz, çalıştır. Fikirler: ders programı asistanı, kulüp etkinlik planlayıcı, harcama takipçisi.

Araç yazarken üç soru sor:
- Açıklamayı okuyan biri aracı **ne zaman** kullanacağını anlıyor mu?
- Yanlış bilgi gelirse araç **düzgün bir hata** döndürüyor mu?
- Geri alınamayan bir iş yapıyorsa `onay=True` mu?''')
kod('''BENIM_ARACLARIM = dict(ARACLAR)  # sıfırdan başlamak için: ARACLAR.clear() deyip kendi araçlarını yaz
BENIM_TALIMATIM = """Buraya agent'ının rolünü ve kurallarını yaz."""

# print(agent("Görevini buraya yaz", talimat=BENIM_TALIMATIM))''')
md('''## Sonraki konular

- **MCP:** araçları farklı agent'lara açan standart. [modelcontextprotocol.io](https://modelcontextprotocol.io)
- **Değerlendirme:** agent'ı örnek bir soru setiyle ölçme.
- **Hazır kütüphaneler:** agent döngüsünü hazır sunan araçlar, ör. LangGraph, OpenAI Agents SDK.''')

hucreler = []
for i, (tur, s) in enumerate(H):
    h = {"cell_type": tur, "id": f"h{i:02d}", "metadata": {}, "source": s.splitlines(keepends=True)}
    if tur == "code":
        h.update(execution_count=None, outputs=[])
    hucreler.append(h)
Path(__file__).with_name("agent_atolyesi.ipynb").write_text(json.dumps({
    "nbformat": 4, "nbformat_minor": 5, "cells": hucreler,
    "metadata": {"colab": {"name": "agent_atolyesi.ipynb", "provenance": []}, "kernelspec": {"display_name": "Python 3", "name": "python3"}, "language_info": {"name": "python"}}},
    ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(len(hucreler), "hücre yazıldı")
