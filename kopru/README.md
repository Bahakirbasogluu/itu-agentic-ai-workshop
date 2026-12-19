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
- `gpt-5.6-luna` gibi, araç çağırmayı ek ayar istemeden destekleyen bir model seç. GPT-6 modelleri chat completions'ta araçla birlikte `reasoning_effort: none` ister ya da hiç çalışmaz; köprü bu ayarı göndermez ([kaynak](https://learn.microsoft.com/azure/foundry/openai/how-to/reasoning#tool-calling-with-reasoning-models)).
- Kota: 60 kişi için dakikada 1,2-1,5 milyon token hedefle. Azure sınırı hesaplarken `CEVAP_TOKEN` değerinin tamamını sayar. Varsayım: kişi başı dakikada bir çalıştırma, çalıştırma başına 4 istek, istek başına 2 bin giriş ve 3 bin cevap tokenı.
- Workshop bitince dağıtımı sil. Kaynağı başka uygulamalar da kullanıyorsa anahtarı yenilemeden önce sahipleriyle konuş; yenilemek onları da keser.

## Ayarlar
| Ad | Anlamı |
|---|---|
| `FOUNDRY_ADRES` | `https://KAYNAK-ADI.openai.azure.com` ya da `https://KAYNAK-ADI.services.ai.azure.com` |
| `FOUNDRY_ANAHTAR` | Kaynağın anahtarı |
| `FOUNDRY_MODEL` | Dağıtımın adı |
| `ODA_KODU` | 6-40 karakter, İngilizce harf, rakam ve tire |
| `BITIS` | Kapanış saati, ör. `2026-12-24T21:00:00+03:00` |
| `TOPLAM_ISTEK` | Bütün workshop için en fazla istek (varsayılan 6000) |
| `DAKIKA_ISTEK` | Bütün salon için dakikada en fazla istek (varsayılan 1400) |
| `CEVAP_TOKEN` | Bir cevabın en fazla uzunluğu (varsayılan 3000) |
