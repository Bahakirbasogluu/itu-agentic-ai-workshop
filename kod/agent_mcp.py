"""Bu agent'ın araçlarını MCP sunucusu yapar. Claude Code, VS Code ya da Cursor aynı araçları kullanabilir.

pip install "mcp>=2" requests
claude mcp add benim-araclarim -e STUDYO_ADRESI=<MCP adresin> -- python agent_mcp.py
"""
import inspect, json, os
import requests
from mcp.server import MCPServer
from mcp.types import ToolAnnotations

# Yalnızca platform kütüphanesindeki araçlar için gerekir. Kendi yazdığın araçlar adres olmadan da çalışır.
KOK, _, ANAHTAR = os.environ.get("STUDYO_ADRESI", "").partition("/mcp/")
KENDI_ARACLARIM = []


def arac(f):
    """Fonksiyonu MCP aracı yapılacaklar listesine ekler."""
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


def studyo(komut, **bilgiler):
    """Platformun bir MCP aracını çağırır. Bu dosya hem MCP sunucusu hem MCP istemcisi."""
    c = requests.post(KOK + "/mcp", timeout=30, headers={"Authorization": "Bearer " + ANAHTAR},
                      json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": komut, "arguments": bilgiler}})
    if not c.ok:
        raise RuntimeError(f"Stüdyo cevap vermedi ({c.status_code}).")
    return json.loads(c.json()["result"]["content"][0]["text"])


def platform_araci(ad):
    """Platformdaki aracı, aynı parametreleri alan bir Python fonksiyonuna çevirir."""
    a = studyo("ayrinti_oku", tur="arac", id=ad)
    tip = {"number": float, "boolean": bool}
    par = [inspect.Parameter(p, inspect.Parameter.KEYWORD_ONLY, annotation=tip.get(s["type"], str) if p in a["zorunlu"] else tip.get(s["type"], str) | None,
                             default=inspect.Parameter.empty if p in a["zorunlu"] else None) for p, s in a["parametreler"].items()]

    def calistir(**b):
        return json.dumps(studyo("arac_calistir", arac=ad, bilgi_notu=BILGI, bilgiler={k: v for k, v in b.items() if v is not None}), ensure_ascii=False)
    calistir.__name__, calistir.__doc__, calistir.__signature__ = ad, a["aciklama"], inspect.Signature(par, return_annotation=str)
    calistir.__annotations__ = {p.name: p.annotation for p in par} | {"return": str}
    return calistir if a["tur"] != "soru" else None  # insana soru sormak istemcinin işi


sunucu = MCPServer(AD, instructions=f"{KART}\n\n{TALIMAT}")
for f in KENDI_ARACLARIM + [platform_araci(a) for a in (ARACLAR if KOK else [])]:
    if f:
        # İstemci adı, açıklamayı ve parametreleri görür. Onay isteyen araç işaretlenir, insana istemci sorar.
        sunucu.tool(annotations=ToolAnnotations(destructive_hint=f.__name__ in ONAY, read_only_hint=f.__name__ not in ONAY))(f)

if __name__ == "__main__":
    sunucu.run()
