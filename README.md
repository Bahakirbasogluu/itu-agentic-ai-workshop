# İTÜ Agentic AI Workshop

İTÜ Yapay Zeka Kulübü'nün 24 Aralık 2026 tarihli Agentic AI workshop'unun uygulama dosyaları.

**Agent Stüdyosu**, herkesin kendi hesabıyla girip agent kurduğu küçük bir platformdur:

- **Agent:** rolü, talimatı, araçları ve onay kuralı. Her adımını izleyebilirsin.
- **Agent ekibi:** bir lider agent işi diğerlerine dağıtır (agent-to-agent).
- **Akış:** agent, koşul, paralel kol ve insan onayı adımlarını tuvalde dizersin.
- **Arayüz asistanı:** ekranını değiştiren agent. "Bana sipariş sayfası yap" dersin, MCP araçlarıyla yapar.
- **Kod:** her agent'ın ve akışın Python karşılığı. Kodu değiştirince platform, platformu değiştirince kod değişir.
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
- **Workshop:** 24 Aralık 2026'da yapıldı. Canlı stüdyo ve hesaplar kapatıldı; aşağıdaki yollarla kendin çalıştırabilirsin.
- **Kendi bilgisayarında:** Node 20 ya da üstü ve Azure AI Foundry'de bir model gerekir. Kurulum: [`kopru/README.md`](kopru/README.md).
- **Hesapsız, internetsiz:** repoyu indir, [`basit/index.html`](basit/index.html) dosyasını tarayıcıda aç. Sektör agent'ları kayıtlı cevaplarla çalışır; istersen kendi [Gemini anahtarını](https://aistudio.google.com/apikey) bağlarsın.
- **Python ile:** [Colab'da](https://colab.research.google.com/github/Bahakirbasogluu/itu-agentic-ai-workshop/blob/main/colab/agent_atolyesi.ipynb) döngünün dört adımını çalıştırıp kendi agent'ını yaz. İlk hücrede kutuyu boş bırakırsan kayıtlı cevaplarla, `gemini` seçersen kendi ücretsiz anahtarınla çalışır. Stüdyoyu kendin yayına aldıysan **Kod > Döngüyü kur** ekranındaki bağlantını da yapıştırabilirsin.

## Üç seviye
1. **Hazır agent'lar:** birini çalıştır, bir aracını kapatıp karşılaştır, asistana görünümü değiştirt.
2. **Kendi agent'ın:** asistana kurdur, talimatını ve araçlarını düzelt, ona bir sayfa yap.
3. **Ekip ve akış:** agent ekibi kur, koşullu ve onaylı bir akış çiz, platforma MCP ile bağlan.

## Kod tarafı
**Kod > Döngüyü kur** ekranı bir agent'ın döngüsünü dört adımda kurar: model, hafıza, araç, döngü ve onay. Solda Python kodu, sağda aynı adımın çalışan hali durur. Ekranın altındaki **Kod yolu** oradan sipariş asistanına, agent ekibine ve akışa götürür.

Stüdyoda bir agent'ı ya da akışı açıp **Kod** düğmesine bas. Üstteki tanım platformla eşlenir, alttaki kod dört farklı yolu gösterir. Dosyalar olduğu gibi çalışır:

| Dosya | Ne gösterir | Kurulum |
|---|---|---|
| [`kod/dongu.py`](kod/dongu.py) | Döngü, dört adımda. Colab'daki ilk dört kod hücresi de budur | `pip install requests` |
| [`kod/agent_python.py`](kod/agent_python.py) | Döngü, araç çağırma, insan onayı, hafıza ve ekip; kütüphanesiz | `pip install requests` |
| [`kod/agent_langchain.py`](kod/agent_langchain.py) | Aynı agent, LangChain ile | `pip install langchain langchain-openai requests` |
| [`kod/agent_mcp.py`](kod/agent_mcp.py) | Agent'ın araçlarını MCP sunucusu yapar | `pip install "mcp>=2" requests` |
| [`kod/agent_a2a.py`](kod/agent_a2a.py) | Agent'ı A2A 1.0 ile başka agent'lara açar | `pip install requests` |
| [`kod/akis_python.py`](kod/akis_python.py) | Akış, düz Python ile | `pip install requests` |
| [`kod/akis_langgraph.py`](kod/akis_langgraph.py) | Aynı akış, LangGraph ile | `pip install langchain langchain-openai requests` |

Dosyalar modeli ve platformun araçlarını stüdyodaki kişisel MCP adresinle kullanır. `python agent_python.py yayinla` dosyadaki tanımı platforma yazar. Platformdaki araçlar yalnızca örnek metin döndürür; kendi bilgisayarında araç fonksiyonlarının içine gerçek kod yazabilirsin.

## Nasıl çalışıyor?
| Dosya | Ne yapar |
|---|---|
| [`platform/motor.js`](platform/motor.js) | Agent döngüsü, agent-to-agent ve akış. Önce buraya bak |
| [`platform/kod-uret.js`](platform/kod-uret.js) | Tanımı Python'a çevirir ve Python'dan geri okur. Kodu çalıştırmaz |
| [`platform/asistan.js`](platform/asistan.js) | Arayüz asistanının talimatı ve MCP araçlarına bağlanması |
| [`kopru/komutlar.mjs`](kopru/komutlar.mjs) | Alanı değiştiren bütün komutlar, şemaları ve denetimi |
| [`kopru/mcp.mjs`](kopru/mcp.mjs) | MCP sunucusu |
| [`vakalar.js`](vakalar.js) | Sektör agent'ları, araçlar ve örnek veriler |

Düğmeler, arayüz asistanı ve dışarıdaki bir MCP istemcisi aynı komutları kullanır. Komutlar yalnızca tanımlı alanları kabul eder: asistan ekrana HTML ya da kod yazamaz.

## MCP ile bağlan
Stüdyoda **MCP** menüsünden kişisel adresini oluştur, sonra uygulamanı seç: Claude (özel bağlayıcı), Claude Code, VS Code ya da Cursor. Adres anahtarı içerir; başlık eklenebilen istemciler `/mcp` adresine `Authorization: Bearer` başlığıyla da bağlanabilir. Sunucu MCP'nin 2026-07-28 sürümünü ve `initialize` kullanan önceki sürümleri konuşur.

## Kendi agent'ını geliştir
Workshop'tan sonra sıfırdan başlamak için: [başlangıç şablonu ve sekiz adımlık rehber](https://github.com/Bahakirbasogluu/agent-baslangic). Bu stüdyonun nasıl geliştiği ve neyin baştan farklı yapılması gerektiği de rehberde. Değişiklikler [CHANGELOG.md](CHANGELOG.md), kodlama agent'ının uyduğu kurallar [AGENTS.md](AGENTS.md) dosyasında.

## Gizlilik
- Her hesap yalnızca kendi alanını görür. Eğitmen ilerlemeyi ve istek sayısını görür, sohbetleri ve agent'ları göremez.
- E-posta ve gerçek ad istenmez. Şifreler düz metin saklanmaz.
- Yazdıkların modele gider. Kişisel ya da gizli bilgi yazma.

## Test
```bash
npm test
```
Aynı testler ve biçim denetimi her push'ta GitHub Actions'ta çalışır. Python dosyaları, taklit sunucuya karşı (paketler: `pip install -r test/requirements.txt`):
```bash
node test/taklit-ortam.mjs 8788
python test/kod_test.py http://127.0.0.1:8788
python test/notebook_test.py http://127.0.0.1:8788
```
Gerçek modelle, sunucu çalışırken:
```bash
node --env-file=kopru/.env test/canli-platform.mjs http://localhost:8080 2 8
```

## Lisans
[MIT](LICENSE). Simgeler [Lucide](https://lucide.dev/license) (ISC), uygulama logoları [Simple Icons](https://github.com/simple-icons/simple-icons) (CC0) projesindendir; logolar ve markalar sahiplerine aittir.
