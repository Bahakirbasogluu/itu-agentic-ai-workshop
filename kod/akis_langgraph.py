"""Aynı akış, LangGraph ile. Her adım bir düğüm, geçişler kenar.

pip install langchain langchain-openai requests
python akis_langgraph.py
"""
import getpass, json, operator, os, re
from typing import Annotated, TypedDict
import requests
from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware
from langchain_core.tools import StructuredTool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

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

model = ChatOpenAI(model="workshop", base_url=KOK + "/v1", api_key=ANAHTAR)


class Durum(TypedDict):
    ciktilar: Annotated[dict, operator.or_]  # adım adı -> çıktısı; aynı anda biten kolların çıktıları birleşir


def graf_kur():
    graf = StateGraph(Durum)
    son = sirayla(graf, ADIMLAR, [(START, "girdi")])
    for dugum, _ in son:
        graf.add_edge(dugum, END)
    return graf.compile(checkpointer=InMemorySaver())


def sirayla(graf, adimlar, gelenler):
    """Adımları düğüm yapıp birbirine bağlar. gelenler: (düğüm, çıktısı) listesi."""
    for a in adimlar:
        ad = re.sub(r"[:|]", " ", a["ad"])  # LangGraph düğüm adında : ve | kabul etmez
        graf.add_node(ad, dugum(a, [cikti for _, cikti in gelenler]))
        for onceki, _ in gelenler:
            graf.add_edge(onceki, ad)
        gelenler = [(ad, a["ad"])]
        if a["tur"] == "kosul":
            # Boş kol, koşuldan doğrudan sonraki adıma geçer
            hedef, uclar = {}, []
            for dal in ("evet", "hayir"):
                gecis = f"{ad} ({dal})"
                graf.add_node(gecis, lambda d, k=a["ad"], g=gecis: {"ciktilar": {g: d["ciktilar"][k]["metin"]}})
                hedef[dal] = gecis
                uclar += sirayla(graf, a[dal], [(gecis, gecis)])
            graf.add_conditional_edges(ad, lambda d, k=a["ad"]: d["ciktilar"][k]["dal"], hedef)
            gelenler = uclar
        if a["tur"] == "paralel":
            kollar = [sirayla(graf, kol, gelenler) for kol in a["kollar"]]
            birlesme = f"{ad} (birleşme)"
            graf.add_node(birlesme, lambda d, u=[k[0][1] for k in kollar], b=birlesme: {"ciktilar": {b: "\n\n".join(d["ciktilar"][x] for x in u)}})
            graf.add_edge([k[0][0] for k in kollar], birlesme)  # bütün kollar bitince geçer
            gelenler = [(birlesme, birlesme)]
    return gelenler


def dugum(a, oncekiler):
    def calistir(durum):
        c = durum["ciktilar"]
        onceki = next(c[o] for o in oncekiler if o in c)
        metin = doldur(a.get("metin", ""), {**c, "onceki": onceki})
        if a["tur"] == "agent":
            cikti = sor(platformdan(a["agent"]), metin)
        elif a["tur"] == "onay":
            # interrupt grafiği durdurur; insan cevap verince aynı yerden devam eder
            if not interrupt({"soru": metin, "metin": onceki}):
                raise SystemExit(f"{a['ad']} adımında reddedildi.")
            cikti = onceki
        elif a["tur"] == "kosul":
            if a["kosul_turu"] == "icerir":
                evet = a["deger"].lower() in onceki.lower()
            else:
                evet = model.invoke(f"Yalnızca EVET ya da HAYIR yaz. Soru: {a['deger']}\n\nMetin:\n{onceki}").content.strip().upper().startswith("EVET")
            cikti = {"dal": "evet" if evet else "hayir", "metin": onceki}
        else:
            cikti = onceki if a["tur"] == "paralel" else metin
        print(f"[{a['ad']}] {str(cikti)[:300]}")
        return {"ciktilar": {a["ad"]: cikti}}
    return calistir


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
    girdi = input("Girdi (boş bırakırsan örnek kullanılır): ").strip() or ORNEK
    graf, ayar = graf_kur(), {"configurable": {"thread_id": "akis"}}
    r = graf.invoke({"ciktilar": {"girdi": girdi}}, ayar)
    while r.get("__interrupt__"):
        s = r["__interrupt__"][0].value
        r = graf.invoke(Command(resume=input(f"\n{s['metin']}\n{s['soru']} (e/h): ").strip().lower().startswith("e")), ayar)
    print("\nBitti. Çizimi görmek için: print(graf.get_graph().draw_mermaid())")
