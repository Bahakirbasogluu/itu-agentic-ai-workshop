"""Bir agent'ın döngüsünü dört adımda kurar: model, hafıza, araç, döngü.

pip install requests
python dongu.py
"""
import getpass, json, os
import requests

# Stüdyoda Kod > Döngüyü kur ekranındaki "Bağlantımı kopyala" düğmesinden
ADRES = os.environ.get("STUDYO_ADRESI") or getpass.getpass("Bağlantın: ").strip()
KOK, ANAHTAR = ADRES.split("/mcp/")


def gonder(govde):
    """İsteği modele iletir, modelin yazdığı mesajı döndürür."""
    c = requests.post(KOK + "/v1/chat/completions", json=govde, timeout=100,
                      headers={"Authorization": "Bearer " + ANAHTAR})
    if not c.ok:
        raise RuntimeError(c.json()["error"]["message"])
    mesaj = {ad: deger for ad, deger in c.json()["choices"][0]["message"].items() if deger}
    if "content" not in mesaj and "tool_calls" not in mesaj:
        raise RuntimeError("Model boş cevap döndürdü, yeniden çalıştır.")
    return mesaj


# ==== ADIM 1: Model ====
def modele_sor(mesajlar, araclar=None):
    """Mesajları modele gönderir, cevabını döndürür."""
    govde = {"messages": mesajlar}
    if araclar:
        govde["tools"] = araclar
    return gonder(govde)


for soru in ["Adım Deniz.", "Adım ne?"]:
    cevap = modele_sor([{"role": "user", "content": soru}])
    print(soru, "->", cevap["content"])


# ==== ADIM 2: Hafıza ====
hafiza = []


def sohbet(metin):
    # 1. Soruyu hafızaya ekle
    hafiza.append({"role": "user", "content": metin})
    # 2. Hafızanın tamamını modele gönder
    cevap = modele_sor(hafiza)
    # 3. Cevabı da hafızaya ekle
    hafiza.append(cevap)
    return cevap["content"]


for soru in ["Adım Deniz.", "Adım ne?"]:
    print(soru, "->", sohbet(soru))


# ==== ADIM 3: Araç ====
def kargo_bak(siparis_no):
    return f"{siparis_no}: Bursa deposunda, yarın yola çıkıyor"


# Modelin gördüğü tanım. Model fonksiyonun içini görmez.
ARACLAR = [{"type": "function", "function": {
    "name": "kargo_bak",
    "description": "Bir siparişin nerede olduğunu söyler.",
    "parameters": {"type": "object", "required": ["siparis_no"],
                   "properties": {"siparis_no": {"type": "string"}}}}}]

cevap = modele_sor([{"role": "user", "content": "SIP-1187 nerede?"}], ARACLAR)
print("Cevap:", cevap.get("content"))
print("İstek:", cevap.get("tool_calls"))


# ==== ADIM 4: Döngü ve onay ====
def onay_var(ad, bilgiler):
    return input(f"{ad}({bilgiler}) çalışsın mı? (e/h): ").lower().startswith("e")


def agent(gorev, en_fazla=8):
    hafiza = [{"role": "user", "content": gorev}]
    for _ in range(en_fazla):
        # 1. Modele sor
        cevap = modele_sor(hafiza, ARACLAR)
        # 2. Cevabını hafızaya ekle
        hafiza.append(cevap)
        if not cevap.get("tool_calls"):
            # 5. Araç istemedi, iş bitti
            return cevap["content"]
        for istek in cevap["tool_calls"]:
            bilgiler = json.loads(istek["function"]["arguments"])
            # 3. İnsan onaylarsa aracı çalıştır
            if onay_var(istek["function"]["name"], bilgiler):
                sonuc = kargo_bak(**bilgiler)
            else:
                sonuc = "Kullanıcı onay vermedi."
            # 4. Sonucu hafızaya ekle ve başa dön
            hafiza.append({"role": "tool", "tool_call_id": istek["id"], "content": sonuc})
    return "Adım sınırına ulaştım."


print(agent("SIP-1187 nerede?"))
