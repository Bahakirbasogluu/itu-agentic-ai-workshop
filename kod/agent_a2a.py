"""Aynı agent, A2A protokolüyle ağa açılır. Başka bir bilgisayardaki agent onu bulup görev verebilir.

pip install requests
python agent_a2a.py                                        agent'ı 8001 portunda aç
python agent_a2a.py sor http://localhost:8001 "Merhaba"    başka bir terminalden görev ver
"""
import getpass, inspect, json, os, sys, uuid
from http.server import BaseHTTPRequestHandler, HTTPServer
import requests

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


# ---- 1. Agent kartı: diğer agent'lar bizi buradan tanır ----
def kart(adres):
    return {"name": AD, "description": KART, "version": "1.0.0",
            "supportedInterfaces": [{"url": adres, "protocolBinding": "JSONRPC", "protocolVersion": "1.0"}],
            "capabilities": {"streaming": False}, "defaultInputModes": ["text/plain"], "defaultOutputModes": ["text/plain"],
            "skills": [{"id": "gorev", "name": AD, "description": KART, "tags": ARACLAR + [f.__name__ for f in KENDI_ARACLARIM] or ["sohbet"]}]}


# ---- 2. Sunucu: kartı verir, SendMessage isteğini agent'a iletir ----
class Sunucu(BaseHTTPRequestHandler):
    def do_GET(self):
        self.yaz(200, kart(f"http://localhost:{PORT}/")) if self.path == "/.well-known/agent-card.json" else self.yaz(404, {})

    def do_POST(self):
        j = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if j.get("method") != "SendMessage":
            return self.yaz(200, {"jsonrpc": "2.0", "id": j.get("id"), "error": {"code": -32601, "message": "Method not found"}})
        gorev = "\n".join(p["text"] for p in j["params"]["message"]["parts"] if "text" in p)
        print("Gelen görev:", gorev)
        mesaj = {"messageId": str(uuid.uuid4()), "role": "ROLE_AGENT", "parts": [{"text": cevapla(gorev)}]}
        self.yaz(200, {"jsonrpc": "2.0", "id": j["id"], "result": {"message": mesaj}})

    def yaz(self, durum, govde):
        self.send_response(durum)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(govde, ensure_ascii=False).encode())

    def log_message(self, *_):
        pass


# ---- 3. İstemci: önce kartı okur, sonra görev verir ----
def gorev_ver(adres, gorev):
    k = requests.get(adres.rstrip("/") + "/.well-known/agent-card.json", timeout=10).json()
    print(f"Bulunan agent: {k['name']}. {k['description']}")
    mesaj = {"messageId": str(uuid.uuid4()), "role": "ROLE_USER", "parts": [{"text": gorev}]}
    c = requests.post(k["supportedInterfaces"][0]["url"], headers={"A2A-Version": "1.0"}, timeout=200,
                      json={"jsonrpc": "2.0", "id": 1, "method": "SendMessage", "params": {"message": mesaj}}).json()
    return c["result"]["message"]["parts"][0]["text"]


# ---- 4. Agent döngüsü: "Python" sekmesindekinin kısası ----
def cevapla(gorev, en_fazla=14):
    araclar = {t["name"]: (t, f) for t, f in [platform_araci(a, BILGI) for a in ARACLAR] + [kendi_aracim(f) for f in KENDI_ARACLARIM]}
    hafiza = [{"role": "system", "content": f"Adın: {AD}\n\n{ROL}\n\nTalimatlar:\n{TALIMAT}\n\n{BILGI}"}, {"role": "user", "content": gorev}]
    for _ in range(en_fazla):
        cevap = modele_sor(hafiza, [{"type": "function", "function": t} for t, _ in araclar.values()])
        if not cevap.get("tool_calls"):
            return cevap["content"]
        hafiza.append({"role": "assistant", "content": cevap.get("content"), "tool_calls": cevap["tool_calls"]})
        for i in cevap["tool_calls"]:
            ad = i["function"]["name"]
            try:
                b = json.loads(i["function"]["arguments"] or "{}")
                sonuc = {"reddedildi": True} if ad in ONAY and not onay_iste(ad, b) else araclar[ad][1](**b)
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


if __name__ == "__main__":
    if sys.argv[1:2] == ["sor"]:
        print("Cevap:", gorev_ver(sys.argv[2], sys.argv[3]))
    else:
        # Stüdyo > MCP ekranındaki kişisel adresin. Model de platformun araçları da bu adresle çalışır.
        ADRES = os.environ.get("STUDYO_ADRESI") or getpass.getpass("MCP adresin: ").strip()
        KOK, ANAHTAR = ADRES.split("/mcp/")
        PORT = int(os.environ.get("PORT", 8001))
        print(f"{AD} hazır: http://localhost:{PORT}")
        HTTPServer(("localhost", PORT), Sunucu).serve_forever()
