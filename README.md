# İTÜ Agentic AI Workshop

İTÜ Yapay Zeka Kulübü'nün 24 Aralık 2026 tarihli Agentic AI workshop'unun uygulama dosyaları.

**Agent Stüdyosu**, herkesin kendi hesabıyla girip agent kurduğu küçük bir platformdur:

- **Agent:** rolü, talimatı, araçları ve onay kuralı. Her adımını izleyebilirsin.
- **Agent ekibi:** bir lider agent işi diğerlerine dağıtır (agent-to-agent).
- **Akış:** agent, koşul, paralel kol ve insan onayı adımlarını tuvalde dizersin.
- **Arayüz asistanı:** ekranını değiştiren agent. "Bana sipariş sayfası yap" dersin, MCP araçlarıyla yapar.
- **Vitrin:** agent'ını ya da akışını sınıfla paylaşırsın.

Hazırlayan: [Baha Kırbaşoğlu](https://github.com/Bahakirbasogluu)

![Ana sayfa: tek yazı kutusundan asistana ya da bir agent'a yazılır](gorsel/ana.png)

Asistana "bana bir sipariş sayfası yap" denince:

![Arayüz asistanının kurduğu sipariş sayfası](gorsel/studyo.png)

| Agent ekibi | Akış |
|---|---|
| ![Kredi ekip lideri iki analiste aynı anda görev veriyor](gorsel/ekip.png) | ![Kredi başvurusu akışı insan onayı bekliyor](gorsel/akis.png) |

Bütün firma, kişi ve tutarlar uydurmadır. Araçlar örnek veriyle çalışır, gerçek bir sisteme bağlı değildir.

## Başla
- **Workshop'ta:** [stüdyoyu aç](https://itu-agentic-workshop.greenstone-88e642e0.westeurope.azurecontainerapps.io), sahnedeki oda koduyla hesap aç. Model 24 Aralık 2026 21.00'e kadar açık; hesaplar workshop'tan sonra silinir.
- **Kendi bilgisayarında:** Node 20 ya da üstü ve Azure AI Foundry'de bir model gerekir. Kurulum: [`kopru/README.md`](kopru/README.md).
- **Hesapsız, internetsiz:** repoyu indir, [`basit/index.html`](basit/index.html) dosyasını tarayıcıda aç. Sektör agent'ları kayıtlı cevaplarla çalışır; istersen kendi [Gemini anahtarını](https://aistudio.google.com/apikey) bağlarsın.
- **Python ile:** [Colab'de](https://colab.research.google.com/github/Bahakirbasogluu/itu-agentic-ai-workshop/blob/main/colab/agent_atolyesi.ipynb) aynı agent'ı sıfırdan yaz.

## Üç seviye
1. **Hazır agent'lar:** birini çalıştır, bir aracını kapatıp karşılaştır, asistana görünümü değiştirt.
2. **Kendi agent'ın:** asistana kurdur, talimatını ve araçlarını düzelt, ona bir sayfa yap.
3. **Ekip ve akış:** agent ekibi kur, koşullu ve onaylı bir akış çiz, platforma MCP ile bağlan.

## Nasıl çalışıyor?
| Dosya | Ne yapar |
|---|---|
| [`platform/motor.js`](platform/motor.js) | Agent döngüsü, agent-to-agent ve akış. Önce buraya bak |
| [`platform/asistan.js`](platform/asistan.js) | Arayüz asistanının talimatı ve MCP araçlarına bağlanması |
| [`kopru/komutlar.mjs`](kopru/komutlar.mjs) | Alanı değiştiren bütün komutlar, şemaları ve denetimi |
| [`kopru/mcp.mjs`](kopru/mcp.mjs) | MCP sunucusu |
| [`vakalar.js`](vakalar.js) | Sektör agent'ları, araçlar ve örnek veriler |

Düğmeler, arayüz asistanı ve dışarıdaki bir MCP istemcisi aynı komutları kullanır. Komutlar yalnızca tanımlı alanları kabul eder: asistan ekrana HTML ya da kod yazamaz.

## MCP ile bağlan
Stüdyoda **MCP** menüsünden kişisel adresini oluştur, sonra uygulamanı seç: Claude (özel bağlayıcı), Claude Code, VS Code ya da Cursor. Adres anahtarı içerir; başlık eklenebilen istemciler `/mcp` adresine `Authorization: Bearer` başlığıyla da bağlanabilir. Sunucu MCP'nin 2026-07-28 sürümünü ve `initialize` kullanan önceki sürümleri konuşur.

## Gizlilik
- Her hesap yalnızca kendi alanını görür. Eğitmen ilerlemeyi ve istek sayısını görür, sohbetleri ve agent'ları göremez.
- E-posta ve gerçek ad istenmez. Şifreler düz metin saklanmaz.
- Yazdıkların modele gider. Kişisel ya da gizli bilgi yazma.

## Test
```bash
npm test
```
Gerçek modelle, sunucu çalışırken:
```bash
node --env-file=kopru/.env test/canli-platform.mjs http://localhost:8080 2 8
```
