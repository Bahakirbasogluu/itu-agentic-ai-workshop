# Workshop sunucusu

Stüdyoyu sunar, hesapları tutar, MCP uç noktasını açar ve model isteklerini Azure AI Foundry'ye iletir. Foundry anahtarı yalnızca sunucuda durur. Bağımlılığı yoktur, Node 20 ya da üstü yeter.

## Yerelde
`.env.example` dosyasını `.env` olarak kopyala, doldur:
```bash
node --env-file=kopru/.env kopru/server.mjs
```
Foundry olmadan, taklit modelle denemek için (oda kodu `ITU-2026`):
```bash
node test/taklit-ortam.mjs 8788
```

## Roller
- **Katılımcı:** oda koduyla hesap açar, yalnızca kendi alanını görür.
- **Eğitmen:** `EGITMEN_KODU` ile hesap açar. "Sınıf" ekranında ilerlemeyi görür, duyuru yapar, modeli durdurur, unutulan şifreyi yeniler, vitrinden paylaşım kaldırır.

Oda kodunu karekoda koymak için adresin sonuna `/#oda=KOD` ekle. Kod adresin `#` bölümünde durduğu için sunucu kayıtlarına düşmez.

## Koruma
- Model ve cevap uzunluğu sunucuda sabittir. Toplam, dakikalık ve kişi başı istek sınırı vardır. `BITIS` saatinden sonra istek ve yeni hesap kabul edilmez.
- Şifreler scrypt ile, oturum ve MCP anahtarları özetlenerek saklanır. Aynı hesaba beş dakikada sekiz yanlış denemeden sonra giriş durur.
- Yazma istekleri yalnızca stüdyonun kendi sayfasından ya da MCP anahtarıyla kabul edilir.
- Yalnızca `DOSYALAR` listesindeki dosyalar sunulur.

## Kayıt
`KAYIT_KLASORU` verilirse her hesap ayrı bir JSON dosyasına yazılır ve sunucu yeniden başlayınca geri gelir. Verilmezse her şey bellekte kalır. Sunucu **tek örnek** çalışmalı. İstek sayacı da kayıttadır; testler de sayılır.

## Foundry tarafında
- Chat completions ve araç çağırma destekleyen bir model dağıt. `FOUNDRY_MODEL` modelin değil, **dağıtımın** adıdır.
- `gpt-5.6-luna` gibi, araç çağırmayı ek ayar istemeden destekleyen bir model seç. GPT-6 modelleri chat completions'ta araçla birlikte `reasoning_effort: none` ister ya da hiç çalışmaz; sunucu bu ayarı göndermez ([kaynak](https://learn.microsoft.com/azure/foundry/openai/how-to/reasoning#tool-calling-with-reasoning-models)).
- Kota: 60 kişi için dakikada 1,5 milyon token ile denendi. Azure sınırı hesaplarken `CEVAP_TOKEN` değerinin tamamını sayar.

## Ayarlar
| Ad | Anlamı |
|---|---|
| `FOUNDRY_ADRES` | `https://KAYNAK-ADI.openai.azure.com` ya da `https://KAYNAK-ADI.services.ai.azure.com` |
| `FOUNDRY_ANAHTAR` | Kaynağın anahtarı |
| `FOUNDRY_MODEL` | Dağıtımın adı |
| `ODA_KODU` | 6-40 karakter, İngilizce harf, rakam ve tire |
| `EGITMEN_KODU` | En az 10 karakter. Boşsa eğitmen hesabı açılamaz |
| `BITIS` | Kapanış saati, ör. `2026-12-24T21:00:00+03:00` |
| `KAYIT_KLASORU` | Hesapların yazılacağı klasör |
| `TOPLAM_ISTEK` | Bütün workshop için en fazla istek (varsayılan 6000) |
| `DAKIKA_ISTEK` | Bütün salon için dakikada en fazla istek (varsayılan 1400) |
| `KISI_ISTEK` | Bir katılımcı için en fazla istek (varsayılan 400) |
| `HESAP_SINIRI` | En fazla hesap (varsayılan 150) |
| `CEVAP_TOKEN` | Bir cevabın en fazla uzunluğu (varsayılan 3000) |
