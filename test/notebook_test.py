"""Notebook'un bütün hücrelerini sırayla çalıştırır: demo modunda ve çalışan bir köprüye karşı.
   python3 test/notebook_test.py [köprü adresi]"""
import builtins, getpass, io, json, os, re, sys
from contextlib import redirect_stdout
from pathlib import Path

NB = json.loads((Path(__file__).parents[1] / "colab/agent_atolyesi.ipynb").read_text(encoding="utf-8"))
KOD = ["".join(h["source"]) for h in NB["cells"] if h["cell_type"] == "code"]

def kos(saglayici, adres="", cevap="e", studyo=""):
    builtins.input = lambda m="": (print(m + cevap), cevap)[1]
    getpass.getpass = lambda m="": studyo if "MCP" in m else os.environ.get("ODA_KODU", "ITU-2026")
    ns, cikti = {"__name__": "__main__"}, []
    for i, k in enumerate(KOD):
        if i == 0:
            k = re.sub('WORKSHOP_ADRESI = "[^"]*"', f'WORKSHOP_ADRESI = "{adres}"', k.replace('SAGLAYICI = "demo"', f'SAGLAYICI = "{saglayici}"'))
        b = io.StringIO()
        with redirect_stdout(b):
            exec(compile(k, f"hücre-{i}", "exec"), ns)
        cikti.append(b.getvalue())
    return ns, "\n".join(cikti)

ns, c = kos("demo"); assert "Siparişin açıldı: SIP-1187. Tutar 9420 TL." in c, c; assert "SORUN" in c; assert "8 palet için fiyat vermiştim." in c, c
_, r = kos("demo", cevap="h"); assert "Onay verilmediği için" in r, r
ns["sogutma_farki"] = None
print("demo: onay ve ret tamam")
# araç hataları döngüyü çökertmez
ns["SAGLAYICI"] = "x"; sira = iter([
    {"role": "assistant", "content": None, "tool_calls": [{"id": "1", "type": "function", "function": {"name": "yok", "arguments": "{}"}}, {"id": "2", "type": "function", "function": {"name": "fiyat_hesapla", "arguments": "{bozuk"}}, {"id": "3", "type": "function", "function": {"name": "fiyat_hesapla", "arguments": '{"km": 1}'}}]},
    {"role": "assistant", "content": "bitti"}])
ns["modele_sor"] = lambda m, a=None: next(sira)
with redirect_stdout(io.StringIO()): assert ns["agent"]("x") == "bitti"
ns["modele_sor"] = lambda m, a=None: {"role": "assistant", "content": None, "tool_calls": [{"id": "1", "type": "function", "function": {"name": "mesafe_bul", "arguments": '{"nereden":"a","nereye":"b"}'}}]}
with redirect_stdout(io.StringIO()): assert "sınırına" in ns["agent"]("x", en_fazla=3)
print("araç hataları ve adım sınırı tamam")
if len(sys.argv) > 1:
    import requests, uuid
    o = requests.Session(); o.post(sys.argv[1] + "/api/kayit-ol", json={"ad": "nb" + uuid.uuid4().hex[:8], "parola": "parola-123", "kod": os.environ.get("ODA_KODU", "ITU-2026")}).raise_for_status()
    _, c = kos("workshop", sys.argv[1], studyo=sys.argv[1] + "/mcp/" + o.post(sys.argv[1] + "/api/mcp-anahtar", json={}).json()["anahtar"])
    assert "{'km': 385}" in c and o.get(sys.argv[1] + "/api/ben").json()["agentlar"][0]["ad"] == "Colab asistanı", c
    assert "Hazır: workshop" in c and "Agent: " in c, c
    print("köprü üzerinden tamam")
