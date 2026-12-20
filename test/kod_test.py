"""kod/ altındaki Python dosyalarını taklit sunucuya karşı gerçekten çalıştırır.
   Önce: node test/taklit-ortam.mjs 8788
   pip install langchain langchain-openai "mcp>=2" a2a-sdk httpx requests
   python test/kod_test.py http://127.0.0.1:8788"""
import asyncio, json, os, re, subprocess, sys, tempfile, time, uuid
from pathlib import Path
import requests

KOK, KOD = sys.argv[1].rstrip("/"), Path(__file__).parents[1] / "kod"
o = requests.Session()
o.post(KOK + "/api/kayit-ol", json={"ad": "kod" + uuid.uuid4().hex[:8], "parola": "parola-123", "kod": "ITU-2026"}).raise_for_status()
ADRES = KOK + "/mcp/" + o.post(KOK + "/api/mcp-anahtar", json={}).json()["anahtar"]
KLASOR = Path(tempfile.mkdtemp())
SIPARIS = '''AD = "Sipariş asistanı"
KART = "Sipariş açar."
ROL = "Sipariş asistanısın."
TALIMAT = "Kısa yaz."
BILGI = ""
ARACLAR = ["musteri_bul", "mesafe_bul", "fiyat_hesapla", "soru_sor", "siparis_ac"]
ONAY = ["siparis_ac"]
EKIP = []


@arac
def kargo_bak(no: str) -> str:
    """Kargonun yerini söyler.

    no: Sipariş numarası
    """
    return f"{no}: Bursa deposunda"
'''
LIDER = SIPARIS.replace("Sipariş asistanı", "Deneme lideri").replace('EKIP = []', 'EKIP = ["Mali analist", "Haber analisti"]').split("\n\n\n@arac")[0] + "\n"


def dosya(ad, tanim=None):
    s = (KOD / ad).read_text(encoding="utf-8")
    if tanim:
        s = re.sub(r"(# ==== TANIM ====\n).*?(# ==== TANIM SONU ====)", lambda m: m[1] + tanim + m[2], s, flags=re.S)
    y = KLASOR / ad
    y.write_text(s, encoding="utf-8")
    return str(y)


def kos(yol, girdi, *arg):
    r = subprocess.run([sys.executable, yol, *arg], input=girdi, capture_output=True, text=True, timeout=90, env={**os.environ, "STUDYO_ADRESI": ADRES})
    assert r.returncode == 0, r.stdout + r.stderr
    return r.stdout


for ad in ("agent_python.py", "agent_langchain.py"):
    c = kos(dosya(ad, SIPARIS), "sipariş var\ne\n\n"); assert "siparis_ac(" in c and "Sipariş asistanı: hazır" in c, c
    c = kos(dosya(ad, SIPARIS), "sipariş var\nh\n\n"); assert "Sipariş asistanı: hazır" in c, c
    c = kos(dosya(ad, LIDER), "incele\n\n"); assert "Deneme lideri: hazır" in c, c
    kos(dosya(ad), "merhaba\ntekrar\n\n")
    print(ad, "tamam")

# yayınla: Python'daki tanım platforma yazılır, fonksiyonun çıktısı şablona döner
c = kos(dosya("agent_python.py", SIPARIS), "", "yayinla"); ben = o.get(KOK + "/api/ben").json()
a = next(x for x in ben["agentlar"] if x["ad"] == "Sipariş asistanı"); assert a["ozel_araclar"] == [{"ad": "kargo_bak", "aciklama": "Kargonun yerini söyler.", "parametreler": [{"ad": "no", "aciklama": "Sipariş numarası"}], "cevap": "{{no}}: Bursa deposunda", "onay": False}], a
kos(dosya("agent_python.py", LIDER), "", "yayinla"); assert any(x["ad"] == "Deneme lideri" and len(x["baglilar"]) == 2 for x in o.get(KOK + "/api/ben").json()["agentlar"])
print("yayinla tamam")

KOLLU = '''AD = "Deneme akışı"
KART = ""
ORNEK = "kötü haber"
ADIMLAR = [
    {"tur": "paralel", "ad": "Araştırma", "kollar": [[{"tur": "agent", "ad": "Mali", "agent": "Mali analist", "metin": "{{girdi}}"}], [{"tur": "metin", "ad": "Haber", "metin": "haber: {{girdi}}"}]]},
    {"tur": "kosul", "ad": "Kötü mü?", "kosul_turu": "icerir", "deger": "kötü", "evet": [{"tur": "onay", "ad": "Uzman", "metin": "Gitsin mi?"}], "hayir": []},
    {"tur": "metin", "ad": "Son", "metin": "SON:{{onceki}}|{{Haber}}"},
]
'''
for ad in ("akis_python.py", "akis_langgraph.py"):
    c = kos(dosya(ad), "\ne\n"); assert "[Cevabı yaz]" in c and "[Sonuç] hazır" in c, c
    c = kos(dosya(ad, KOLLU), "\ne\n"); assert "[Son] SON:hazır\n\nhaber: kötü haber|haber: kötü haber" in c, c
    c = kos(dosya(ad, KOLLU), "iyi\n"); assert "[Uzman]" not in c and "[Son] SON:hazır" in c, c
    print(ad, "tamam")
kos(dosya("akis_python.py", KOLLU), "", "yayinla"); assert any(x["ad"] == "Deneme akışı" for x in o.get(KOK + "/api/ben").json()["akislar"])


for girdi, beklenen in (("e\n", "Bursa deposunda"), ("h\n", "onay vermedi")):
    c = kos(str(KOD / "dongu.py"), girdi)
    bir, iki = [x for x in c.splitlines() if x.startswith("Adım ne?")]
    assert "bilmiyorum" in bir and "Deniz" in iki and "Cevap: None" in c and "'kargo_bak'" in c, c
    assert beklenen in c.splitlines()[-1], c
print("dongu.py tamam")


async def mcp_dene():
    from mcp import Client, StdioServerParameters
    p = StdioServerParameters(command=sys.executable, args=[dosya("agent_mcp.py", SIPARIS)], env={**os.environ, "STUDYO_ADRESI": ADRES})
    from mcp.client.stdio import stdio_client
    async with Client(stdio_client(p)) as c:
        t = {x.name: x for x in (await c.list_tools()).tools}
        assert set(t) == {"kargo_bak", "musteri_bul", "mesafe_bul", "fiyat_hesapla", "siparis_ac"} and t["siparis_ac"].annotations.destructive_hint, t
        assert "Bursa deposunda" in (await c.call_tool("kargo_bak", {"no": "7"})).content[0].text
        assert "9420" in (await c.call_tool("fiyat_hesapla", {"km": 450, "palet": 8})).content[0].text
asyncio.run(mcp_dene()); print("agent_mcp.py tamam")


async def a2a_dene(adres):
    import httpx
    from a2a.client import ClientConfig, create_client
    from a2a.types import Message, Part, Role, SendMessageRequest
    async with httpx.AsyncClient(timeout=30) as h:
        c = await create_client(adres, ClientConfig(httpx_client=h, streaming=False))
        async for r in c.send_message(SendMessageRequest(message=Message(message_id="1", role=Role.ROLE_USER, parts=[Part(text="merhaba")]))):
            assert "hazır" in str(r), r
env = {**os.environ, "STUDYO_ADRESI": ADRES, "PORT": "8911"}
s = subprocess.Popen([sys.executable, dosya("agent_a2a.py")], env=env, stdout=subprocess.DEVNULL)
try:
    time.sleep(1.5); c = kos(dosya("agent_a2a.py"), "", "sor", "http://localhost:8911", "merhaba"); assert "Bulunan agent: Kulüp asistanı" in c and "Cevap: hazır" in c, c
    asyncio.run(a2a_dene("http://localhost:8911")); print("agent_a2a.py tamam (resmi a2a-sdk istemcisiyle de)")
finally: s.kill()
