# İTÜ Agentic AI Workshop

İTÜ Yapay Zeka Kulübü'nün 24 Aralık 2026 tarihli Agentic AI workshop'unun uygulama dosyaları. İki bölümden oluşur:

- **Agent Stüdyosu:** hazır agent'ları çalıştırma, talimatını ve araçlarını değiştirme, her adımını izleme. Kod gerekmez.
- **Colab:** aynı agent'ı Python ile sıfırdan yazma.

Hazırlayan: [Baha Kırbaşoğlu](https://github.com/Bahakirbasogluu)

![Agent Stüdyosu ekranı](gorsel/studyo.png)

Bütün firma, kişi ve tutarlar uydurmadır.

## Başla
- **Stüdyo (tarayıcıda):** [stüdyoyu aç](https://itu-agentic-workshop.greenstone-88e642e0.westeurope.azurecontainerapps.io). Workshop modeli için oda kodu sahnede yazar ve 24 Aralık 2026 21.00'e kadar geçerlidir.
- **Stüdyo (kendi bilgisayarında):** repoyu indir (**Code > Download ZIP**), `index.html` dosyasını tarayıcıda aç. Kurulum yok. Demo modu anahtarsız çalışır.
- **Colab:** [agent_atolyesi.ipynb](https://colab.research.google.com/github/Bahakirbasogluu/itu-agentic-ai-workshop/blob/main/colab/agent_atolyesi.ipynb) ile aynı agent'ı Python'da sıfırdan yaz.

## Üç seviye
1. **Kod yok (stüdyo):** talimatı değiştir, bir aracı kapat, onay kuralını kaldır. Sonuç nasıl değişti?
2. **Biraz Python (Colab, görev A ve B):** agent'a yeni bir araç yaz.
3. **İleri (Colab, görev C):** cevabı denetleyen ikinci bir agent bağla ya da kendi agent'ını kur.

## Vakalar
| Sektör | Agent ne yapar | İnsan nerede karar verir |
|---|---|---|
| Lojistik | Maildeki talebi siparişe çevirir, eksik bilgiyi sorar | Sipariş açma |
| Bankacılık | Belgeleri ve haberleri inceler, gerekçeli öneri yazar | Önerinin kaydı ve kredi kararı |
| İnsan kaynakları | Politikadan kaynaklı cevap verir, izin talebi hazırlar | Talep ve hassas konular |
| İlaç ve üretim | Sonuçları limitlerle karşılaştırır, sapmayı raporlar | Partinin serbest bırakılması |

## Nasıl çalışıyor?
- [`agent.js`](agent.js): agent döngüsü. Modele sor, aracı çalıştır, sonucu geri ver, tekrarla.
- [`vakalar.js`](vakalar.js): vakalar, araçlar ve örnek veriler. Yeni araç eklemek için buraya bak.
- [`app.js`](app.js): arayüz.
- [`kopru/`](kopru/README.md): workshop modelini oda koduyla açan küçük sunucu.

## Model seçenekleri
| Mod | Ne gerekir | Nereye gider |
|---|---|---|
| Demo | Hiçbir şey | Model çağrılmaz, adımlar kayıtlıdır; araçlar gerçekten çalışır |
| Kendi Gemini anahtarın | [Google AI Studio](https://aistudio.google.com/apikey) anahtarı | Tarayıcından doğrudan Google'a |
| Workshop modeli | Sahnedeki oda kodu | Workshop sunucusu üzerinden modele |

Kişisel ya da gizli bilgi yazma.

## Test
```bash
npm test
```
Notebook'un bütün hücreleri için: `python3 test/notebook_test.py`

Gerçek modelle bütün vakalar için, köprü çalışırken: `node --env-file=kopru/.env test/canli.mjs http://localhost:8080 3`
