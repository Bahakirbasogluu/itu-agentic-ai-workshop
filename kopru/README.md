# Workshop köprüsü

Stüdyoyu sunar ve model isteklerini Azure AI Foundry'ye iletir. Foundry anahtarı yalnızca sunucuda durur, katılımcı oda kodunu kullanır. Bağımlılığı yoktur, Node 20 ya da üstü yeter.

## Koruma
- Model ve cevap uzunluğu sunucuda sabittir, katılımcı değiştiremez.
- Dakikalık ve toplam istek sınırı vardır.
- `BITIS` saatinden sonra istek kabul etmez.
- Yalnızca stüdyonun beş dosyasını sunar; konuşmaları kaydetmez.

Sayaçlar bellekte tutulur. Sunucu **tek örnek** çalışmalı; yeniden başlarsa sayaçlar sıfırlanır.

## Yerelde
`.env.example` dosyasını `.env` olarak kopyala, doldur:
```bash
node --env-file=kopru/.env kopru/server.mjs
```
Foundry olmadan denemek için (oda kodu `ITU-2026`):
```bash
node test/taklit-ortam.mjs 8788
```

## Foundry tarafında
- Chat completions ve araç çağırma (tool calling) destekleyen bir model dağıt. `FOUNDRY_MODEL` modelin değil, **dağıtımın** adıdır.
- Kota: 60 kişi için dakikada en az 300 istek ve 400 bin token hedefle. Bu bir varsayımdır: kişi başı dakikada bir çalıştırma ve çalıştırma başına yaklaşık 6 bin token.
- Workshop bitince anahtarı yenile ya da kaynağı sil.

## Ayarlar
| Ad | Anlamı |
|---|---|
| `FOUNDRY_ADRES` | `https://KAYNAK-ADI.openai.azure.com` ya da `https://KAYNAK-ADI.services.ai.azure.com` |
| `FOUNDRY_ANAHTAR` | Kaynağın anahtarı |
| `FOUNDRY_MODEL` | Dağıtımın adı |
| `ODA_KODU` | 6-40 karakter, İngilizce harf, rakam ve tire |
| `BITIS` | Kapanış saati, ör. `2026-12-24T21:00:00+03:00` |
| `TOPLAM_ISTEK` | Bütün workshop için en fazla istek (varsayılan 6000) |
| `DAKIKA_ISTEK` | Bütün salon için dakikada en fazla istek (varsayılan 300) |
| `CEVAP_TOKEN` | Bir cevabın en fazla uzunluğu (varsayılan 3000) |
