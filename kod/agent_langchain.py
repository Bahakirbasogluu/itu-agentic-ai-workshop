"""Aynı agent, LangChain ile. Döngü, hafıza ve insan onayı kütüphaneden gelir.

pip install langchain langchain-openai requests
python agent_langchain.py
"""
import getpass, json, os, re
import requests
from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware
from langchain_core.tools import StructuredTool, tool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

# Stüdyo > MCP ekranındaki kişisel adresin. Model de platformun araçları da bu adresle çalışır.
ADRES = os.environ.get("STUDYO_ADRESI") or getpass.getpass("MCP adresin: ").strip()
KOK, ANAHTAR = ADRES.split("/mcp/")
KENDI_ARACLARIM = []


def arac(f):
    """Fonksiyonu LangChain aracı yapar."""
    KENDI_ARACLARIM.append(tool(f))
    return KENDI_ARACLARIM[-1]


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

model = ChatOpenAI(model="workshop", base_url=KOK + "/v1", api_key=ANAHTAR)


def agent_kur(ad, rol, talimat, bilgi="", araclar=(), onay=()):
    # create_agent döngüyü hazır verir: modele sor, aracı çalıştır, sonucu ekle, tekrarla
    return create_agent(
        model, list(araclar),
        system_prompt=f"Adın: {ad}\n\n{rol}\n\nTalimatlar:\n{talimat}" + (f"\n\nBilgi notu:\n{bilgi}" if bilgi else ""),
        middleware=[HumanInTheLoopMiddleware({a: {"allowed_decisions": ["approve", "reject"]} for a in onay})] if onay else [],  # insan onayı
        checkpointer=InMemorySaver(),  # hafıza
    )


def sor(agent, gorev, konusma="1"):
    """Aynı konusma numarasıyla sorulan görevler aynı hafızayı kullanır."""
    ayar = {"configurable": {"thread_id": konusma}}
    r = agent.invoke({"messages": [{"role": "user", "content": gorev}]}, ayar)
    while r.get("__interrupt__"):  # onay isteyen araçta durur, cevapla devam eder
        kararlar = []
        for istenen in r["__interrupt__"][0].value["action_requests"]:
            tamam = input(f"  {istenen['name']}({istenen['args']}) çalışsın mı? (e/h): ").lower().startswith("e")
            kararlar.append({"type": "approve"} if tamam else {"type": "reject", "message": "İnsan onay vermedi."})
        r = agent.invoke(Command(resume={"decisions": kararlar}), ayar)
    return r["messages"][-1].content


def platformdan(ad):
    """Platformdaki bir agent'ı tanımıyla birlikte getirir."""
    a = studyo("ayrinti_oku", tur="agent", id=ad)
    return agent_kur(a["ad"], a["rol"], a["talimat"], a["bilgi"],
                     [platform_araci(t["ad"], a["bilgi"]) for t in a["araclar"]] + [sablon_araci(t) for t in a["ozel_araclar"]],
                     [t["ad"] for t in a["araclar"] + a["ozel_araclar"] if t["onay"]])


def ekip_araci(ekip):
    """Ekibi tek bir araç yapar: lider, görevi ve kime verdiğini yazar."""
    uyeler = {ad: platformdan(ad) for ad in ekip}
    par = {"agent": {"type": "string", "enum": list(ekip)}, "gorev": {"type": "string"}}
    return StructuredTool.from_function(lambda agent, gorev: sor(uyeler[agent], gorev), name="agent_sor", description="Ekibindeki bir agent'a görev verir.",
                                        args_schema={"type": "object", "title": "agent_sor", "properties": par, "required": list(par)})


def istek(yol, govde):
    c = requests.post(KOK + yol, json=govde, timeout=100, headers={"Authorization": "Bearer " + ANAHTAR})
    if not c.ok:
        raise RuntimeError(f"Stüdyo cevap vermedi ({c.status_code}): " + c.json()["error"]["message"])
    return c.json()


def studyo(komut, **bilgiler):
    """Platformun bir MCP aracını çağırır."""
    c = istek("/mcp", {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": komut, "arguments": bilgiler}})
    return json.loads(c["result"]["content"][0]["text"])


def platform_araci(ad, bilgi=""):
    """Platformun kütüphanesindeki bir aracı MCP üzerinden kullanır."""
    a = studyo("ayrinti_oku", tur="arac", id=ad)
    def calistir(**b):
        if a["tur"] == "soru":
            return {"cevap": input(f"  {b['soru']} ")}
        return studyo("arac_calistir", arac=ad, bilgiler=b, bilgi_notu=bilgi)
    sema = {"type": "object", "title": ad, "properties": a["parametreler"], "required": a["zorunlu"]}
    return StructuredTool.from_function(calistir, name=ad, description=a["aciklama"], args_schema=sema)


def sablon_araci(t):
    """Platformda yazılmış araç: hazır metin döndürür."""
    par = {p["ad"]: {"type": "string", "description": p["aciklama"]} for p in t["parametreler"]}
    sema = {"type": "object", "title": t["ad"], "properties": par, "required": list(par)}
    return StructuredTool.from_function(lambda **b: doldur(t["cevap"], b), name=t["ad"], description=t["aciklama"], args_schema=sema)


def doldur(sablon, degerler):
    """{{ad}} yazan yerlere değerleri koyar."""
    return re.sub(r"\{\{\s*(.+?)\s*\}\}", lambda m: str(degerler.get(m[1], m[0])), sablon)


if __name__ == "__main__":
    araclar = [platform_araci(a, BILGI) for a in ARACLAR] + KENDI_ARACLARIM + ([ekip_araci(EKIP)] if EKIP else [])
    ben = agent_kur(AD, ROL, TALIMAT, BILGI, araclar, ONAY)
    while gorev := input("\nSen: ").strip():
        print(f"{AD}:", sor(ben, gorev))
