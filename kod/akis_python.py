"""Akışın tamamı, düz Python ile. Sırayı kod belirler; agent yalnızca kendi adımında çalışır.

pip install requests
python akis_python.py
"""
import getpass, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import requests

# Stüdyo > MCP ekranındaki kişisel adresin. Model de platformun araçları da bu adresle çalışır.
ADRES = os.environ.get("STUDYO_ADRESI") or getpass.getpass("MCP adresin: ").strip()
KOK, ANAHTAR = ADRES.split("/mcp/")


# ==== TANIM ====
AD = "Gelen mail"
KART = "Maili türüne göre ayırır."
ORNEK = "Dün gelen 6 paletin ikisi ezilmişti."

ADIMLAR = [
    {"tur": "agent", "ad": "Türünü bul", "agent": "Mail ayırıcı", "metin": "{{girdi}}"},
    {"tur": "kosul", "ad": "Sipariş mi?", "kosul_turu": "icerir", "deger": "sipariş",
     "evet": [{"tur": "metin", "ad": "Siparişe ilet", "metin": "Sipariş ekibine iletildi: {{girdi}}"}],
     "hayir": [{"tur": "agent", "ad": "Cevabı yaz", "agent": "Cevap yazarı", "metin": "{{girdi}}"},
               {"tur": "onay", "ad": "Cevabı kontrol et", "metin": "Bu cevap gönderilsin mi?"}]},
    {"tur": "metin", "ad": "Sonuç", "metin": "{{onceki}}"},
]
# ==== TANIM SONU ====


def sirayla(adimlar, onceki, ciktilar):
    for a in adimlar:
        onceki = ciktilar[a["ad"]] = adim(a, onceki, ciktilar)
        print(f"[{a['ad']}] {str(onceki)[:300]}")
    return onceki


def adim(a, onceki, ciktilar):
    metin = doldur(a.get("metin", ""), {**ciktilar, "onceki": onceki})
    if a["tur"] == "agent":
        return agent_calistir(a["agent"], metin)
    if a["tur"] == "metin":
        return metin
    if a["tur"] == "onay":
        if not input(f"\n{onceki}\n{metin} (e/h): ").strip().lower().startswith("e"):
            sys.exit(f"{a['ad']} adımında reddedildi.")
        return onceki
    if a["tur"] == "kosul":
        if a["kosul_turu"] == "icerir":
            evet = a["deger"].lower() in onceki.lower()
        else:
            soru = f"Yalnızca EVET ya da HAYIR yaz. Soru: {a['deger']}\n\nMetin:\n{onceki}"
            evet = modele_sor([{"role": "user", "content": soru}], [])["content"].strip().upper().startswith("EVET")
        return sirayla(a["evet"] if evet else a["hayir"], onceki, ciktilar)
    if a["tur"] == "paralel":
        with ThreadPoolExecutor() as havuz:  # kollar aynı anda çalışır
            return "\n\n".join(havuz.map(lambda kol: sirayla(kol, onceki, ciktilar), a["kollar"]))


def agent_calistir(ad, gorev, en_fazla=14):
    """Platformdaki agent'ı tanımıyla getirir ve döngüsünü çalıştırır."""
    a = studyo("ayrinti_oku", tur="agent", id=ad)
    araclar = {t["name"]: (t, f) for t, f in [platform_araci(x["ad"], a["bilgi"]) for x in a["araclar"]] + [sablon_araci(x) for x in a["ozel_araclar"]]}
    onayli = {x["ad"] for x in a["araclar"] + a["ozel_araclar"] if x["onay"]}
    hafiza = [{"role": "system", "content": f"{a['rol']}\n\nTalimatlar:\n{a['talimat']}\n\n{a['bilgi']}"}, {"role": "user", "content": gorev}]
    for _ in range(en_fazla):
        cevap = modele_sor(hafiza, [{"type": "function", "function": t} for t, _ in araclar.values()])
        if not cevap.get("tool_calls"):
            return cevap["content"]
        hafiza.append({"role": "assistant", "content": cevap.get("content"), "tool_calls": cevap["tool_calls"]})
        for i in cevap["tool_calls"]:
            arac = i["function"]["name"]
            try:
                b = json.loads(i["function"]["arguments"] or "{}")
                sonuc = {"reddedildi": True} if arac in onayli and not onay_iste(arac, b) else araclar[arac][1](**b)
            except Exception as e:
                sonuc = {"hata": str(e)}
            hafiza.append({"role": "tool", "tool_call_id": i["id"], "content": json.dumps(sonuc, ensure_ascii=False)})
    return "Adım sınırına ulaştım."


def istek(yol, govde):
    c = requests.post(KOK + yol, json=govde, timeout=100, headers={"Authorization": "Bearer " + ANAHTAR})
    if not c.ok:
        raise RuntimeError(f"Stüdyo cevap vermedi ({c.status_code}): " + c.json()["error"]["message"])
    return c.json()


def studyo(komut, **bilgiler):
    """Platformun bir MCP aracını çağırır."""
    c = istek("/mcp", {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": komut, "arguments": bilgiler}})
    return json.loads(c["result"]["content"][0]["text"])


def modele_sor(mesajlar, araclar):
    c = istek("/v1/chat/completions", {"messages": mesajlar, **({"tools": araclar} if araclar else {})})
    return c["choices"][0]["message"]


def onay_iste(ad, bilgiler):
    return input(f"  {ad}({bilgiler}) çalışsın mı? (e/h): ").strip().lower().startswith("e")


def platform_araci(ad, bilgi=""):
    """Platformun kütüphanesindeki bir aracı MCP üzerinden kullanır."""
    a = studyo("ayrinti_oku", tur="arac", id=ad)
    tanim = {"name": ad, "description": a["aciklama"],
             "parameters": {"type": "object", "properties": a["parametreler"], "required": a["zorunlu"]}}
    if a["tur"] == "soru":
        return tanim, lambda soru: {"cevap": input(f"  {soru} ")}
    return tanim, lambda **b: studyo("arac_calistir", arac=ad, bilgiler=b, bilgi_notu=bilgi)


def sablon_araci(t):
    """Ekip arkadaşının platformda yazılmış aracı: hazır metin döndürür."""
    par = {p["ad"]: {"type": "string", "description": p["aciklama"]} for p in t["parametreler"]}
    tanim = {"name": t["ad"], "description": t["aciklama"], "parameters": {"type": "object", "properties": par, "required": list(par)}}
    return tanim, lambda **b: doldur(t["cevap"], b)


def doldur(sablon, degerler):
    """{{ad}} yazan yerlere değerleri koyar."""
    return re.sub(r"\{\{\s*(.+?)\s*\}\}", lambda m: str(degerler.get(m[1], m[0])), sablon)


def yayinla():
    """Bu dosyadaki akışı platforma yazar."""
    tanim = {"aciklama": KART, "ornek": ORNEK, "adimlar": ADIMLAR}
    var = any(a["ad"] == AD for a in studyo("platformu_oku")["akislar"])
    return studyo("akis_guncelle", akis=AD, **tanim) if var else studyo("akis_olustur", ad=AD, **tanim)


if __name__ == "__main__":
    if "yayinla" in sys.argv:
        print(yayinla())
    else:
        girdi = input("Girdi (boş bırakırsan örnek kullanılır): ").strip() or ORNEK
        print("\nSonuç:", sirayla(ADIMLAR, girdi, {"girdi": girdi}))
