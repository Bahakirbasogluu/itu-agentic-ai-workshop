"""Agent'ın tamamı: araçlar, döngü, insan onayı ve hafıza. Hazır kütüphane yok.

pip install requests
python agent_python.py            agent'la konuş
python agent_python.py yayinla    bu dosyadaki tanımı platforma yaz
"""
import getpass, inspect, json, os, re, sys
import requests

# Stüdyo > MCP ekranındaki kişisel adresin. Model de platformun araçları da bu adresle çalışır.
ADRES = os.environ.get("STUDYO_ADRESI") or getpass.getpass("MCP adresin: ").strip()
KOK, ANAHTAR = ADRES.split("/mcp/")
KENDI_ARACLARIM = []


def arac(f):
    """Fonksiyonu agent'ın aracı yapar."""
    KENDI_ARACLARIM.append(f)
    return f


# ==== TANIM ====
AD = "Kulüp asistanı"
KART = "Kulüple ilgili soruları bilgi notundan cevaplar."
ROL = "Bir öğrenci kulübünün yeni üyelerine yardım eden asistansın."
TALIMAT = """Cevabı kısa yaz.
Bilmediğin bir şeyi uydurma."""
BILGI = ""

ARACLAR = ["hesapla", "mesaj_gonder"]
ONAY = ["mesaj_gonder"]
EKIP = []


@arac
def stok_bak(urun: str) -> str:
    """Kulüp deposundaki stoğu getirir.

    urun: Aranacak ürünün adı
    """
    return f"{urun}: 14 adet, 45 TL"
# ==== TANIM SONU ====


class Agent:
    def __init__(self, ad, rol, talimat, bilgi="", araclar=(), onay=(), ekip=()):
        self.ad, self.onay, self.ekip = ad, set(onay), {e: None for e in ekip}
        self.araclar = {tanim["name"]: (tanim, calistir) for tanim, calistir in araclar}
        if ekip:
            par = {"agent": {"type": "string", "enum": list(ekip)}, "gorev": {"type": "string"}}
            self.araclar["agent_sor"] = ({"name": "agent_sor", "description": "Ekibindeki bir agent'a görev verir.",
                                          "parameters": {"type": "object", "properties": par, "required": list(par)}}, self.ekibe_sor)
        notlar = f"\n\nBilgi notu:\n{bilgi}" if bilgi else ""
        self.hafiza = [{"role": "system", "content": f"Adın: {ad}\n\n{rol}\n\nTalimatlar:\n{talimat}{notlar}"}]

    def sor(self, gorev, en_fazla=14):
        self.hafiza.append({"role": "user", "content": gorev})
        for _ in range(en_fazla):
            # 1. Modele sor: hafızanın tamamı ve araç tanımları gider
            cevap = modele_sor(self.hafiza, [{"type": "function", "function": t} for t, _ in self.araclar.values()])
            # 2. Modelin cevabını hafızaya ekle
            self.hafiza.append({k: cevap.get(k) for k in ("role", "content", "tool_calls") if k != "tool_calls" or cevap.get(k)})
            if not cevap.get("tool_calls"):
                # 5. Model araç istemedi: iş bitti
                return cevap["content"]
            for istenen in cevap["tool_calls"]:
                # 3. Modelin istediği aracı çalıştır
                sonuc = self.arac_calistir(istenen["function"])
                # 4. Aracın sonucunu hafızaya ekle ve başa dön
                self.hafiza.append({"role": "tool", "tool_call_id": istenen["id"], "content": json.dumps(sonuc, ensure_ascii=False)})
        return "Adım sınırına ulaştım."

    def arac_calistir(self, istenen):
        ad = istenen["name"]
        try:
            bilgiler = json.loads(istenen["arguments"] or "{}")
            # İnsan onayı: model istese bile araç onaysız çalışmaz
            if ad in self.onay and not onay_iste(ad, bilgiler):
                return {"reddedildi": True}
            sonuc = self.araclar[ad][1](**bilgiler)
        except Exception as e:
            bilgiler, sonuc = istenen["arguments"], {"hata": str(e)}
        print(f"  {self.ad} > {ad}({bilgiler}) -> {str(sonuc)[:200]}")
        return sonuc

    def ekibe_sor(self, agent, gorev):
        """Agent-to-agent: ekip arkadaşı kendi talimatı, araçları ve hafızasıyla çalışır."""
        self.ekip[agent] = self.ekip[agent] or platformdan(agent)
        return {"cevap": self.ekip[agent].sor(gorev)}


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


def belge(f):
    """Fonksiyonun açıklamasını ve parametrelerini docstring'den okur."""
    aciklama, _, kalan = inspect.getdoc(f).partition("\n\n")
    notlar = dict(s.split(": ", 1) for s in kalan.splitlines() if ": " in s)
    return aciklama, {p: notlar.get(p, p) for p in inspect.signature(f).parameters}


def kendi_aracim(f):
    aciklama, par = belge(f)
    tanim = {"name": f.__name__, "description": aciklama,
             "parameters": {"type": "object", "properties": {p: {"type": "string", "description": a} for p, a in par.items()}, "required": list(par)}}
    return tanim, f


def sablon_araci(t):
    """Ekip arkadaşının platformda yazılmış aracı: hazır metin döndürür."""
    par = {p["ad"]: {"type": "string", "description": p["aciklama"]} for p in t["parametreler"]}
    tanim = {"name": t["ad"], "description": t["aciklama"], "parameters": {"type": "object", "properties": par, "required": list(par)}}
    return tanim, lambda **b: doldur(t["cevap"], b)


def doldur(sablon, degerler):
    """{{ad}} yazan yerlere değerleri koyar."""
    return re.sub(r"\{\{\s*(.+?)\s*\}\}", lambda m: str(degerler.get(m[1], m[0])), sablon)


def platformdan(ad):
    """Platformdaki bir agent'ı tanımıyla birlikte getirir."""
    a = studyo("ayrinti_oku", tur="agent", id=ad)
    return Agent(a["ad"], a["rol"], a["talimat"], a["bilgi"],
                 [platform_araci(t["ad"], a["bilgi"]) for t in a["araclar"]] + [sablon_araci(t) for t in a["ozel_araclar"]],
                 [t["ad"] for t in a["araclar"] + a["ozel_araclar"] if t["onay"]])


def yayinla():
    """Bu dosyadaki tanımı platforma yazar. Araç fonksiyonlarının örnek çıktısı da gider."""
    ozel = []
    for f in KENDI_ARACLARIM:
        aciklama, par = belge(f)
        ozel.append({"ad": f.__name__, "aciklama": aciklama, "onay": f.__name__ in ONAY, "cevap": str(f(**{p: "{{" + p + "}}" for p in par})),
                     "parametreler": [{"ad": p, "aciklama": a} for p, a in par.items()]})
    tanim = {"aciklama": KART, "rol": ROL, "talimat": TALIMAT, "bilgi": BILGI, "baglilar": EKIP, "ozel_araclar": ozel,
             "araclar": [{"ad": a, "onay": a in ONAY} for a in ARACLAR]}
    var = any(a["ad"] == AD for a in studyo("platformu_oku")["agentlar"])
    return studyo("agent_guncelle", agent=AD, **tanim) if var else studyo("agent_olustur", ad=AD, **tanim)


if __name__ == "__main__":
    if "yayinla" in sys.argv:
        print(yayinla())
    else:
        ben = Agent(AD, ROL, TALIMAT, BILGI, [platform_araci(a, BILGI) for a in ARACLAR] + [kendi_aracim(f) for f in KENDI_ARACLARIM], ONAY, EKIP)
        while gorev := input("\nSen: ").strip():
            print(f"{AD}:", ben.sor(gorev))
