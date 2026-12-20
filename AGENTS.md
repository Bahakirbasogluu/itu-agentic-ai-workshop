# Agent Stüdyosu

İTÜ Agentic AI workshop'unun uygulaması. Kod, yorum ve arayüz metni Türkçedir; dosya ve değişken adlarında Türkçe karakter kullanılmaz.

## Komutlar
- Testler: `npm test`
- Biçim: `npx --yes prettier@3.10.3 --write .`
- Taklit modelle çalıştırma (anahtar gerekmez, oda kodu `ITU-2026`): `node test/taklit-ortam.mjs 8788`
- Python örnekleri: önce taklit sunucu, sonra `python test/kod_test.py http://127.0.0.1:8788`

## Yapı
- `platform/`: tarayıcıda çalışan arayüz. Derleme adımı ve kütüphane yok. Agent döngüsü `motor.js` içinde.
- `kopru/`: sunucu. `server.mjs` HTTP ve hesaplar, `depo.mjs` kayıt, `komutlar.mjs` alanı değiştiren komutlar, `mcp.mjs` MCP.
- `kod/`: öğrencilerin çalıştırdığı Python dosyaları. `dongu.py` değişince `python3 colab/uret.py` çalıştırılır; `platform/dongu.js` aynı adımları uygular.
- `test/`: `sahte-foundry.mjs` modelin taklididir, testler gerçek modele gitmez.

## Kurallar
- Sunucuya npm paketi ekleme. Gerekirse önce sor.
- Alanı değiştiren her yeni iş `kopru/komutlar.mjs` içinde şemalı bir komut olur. Arayüz, asistan ve MCP aynı komutu kullanır.
- Yetki ve sınırlar sunucuda denetlenir. Arayüzde düğmeyi gizlemek yetmez.
- Tarayıcıya yeni bir dosya sunulacaksa `kopru/server.mjs` içindeki `DOSYALAR` listesine eklenir.
- Ekrana yazı `el()` ile konur, `innerHTML` kullanılmaz.
- Her davranış değişikliği testle gelir. Mevcut testi geçsin diye gevşetme.
- `.env` dosyasını okuma, içeriğini yazdırma.
- Kullanıcının göreceği değişikliği `CHANGELOG.md` içindeki "Yayınlanmadı" bölümüne ekle.
- İstenmeden commit, push ya da yayın yapma.

## Bitti demeden önce
`npm test` geçer, biçim denetimi temizdir ve değişiklik tarayıcıda denenmiştir.
