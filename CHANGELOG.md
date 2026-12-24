# Değişiklikler

Kullanıcının fark edeceği değişiklikler. Bu dosya 20 Aralık 2026'da, önceki sürümler commit geçmişine bakılarak yazıldı.

## Yayınlanmadı
### Değişti
- Workshop sunucusu kapandı: README ve Colab artık kapanan adrese yönlendirmiyor, Colab boş kutuyla ya da Gemini anahtarıyla çalışıyor

## 20 Aralık 2026, akşam
### Eklendi
- Döngüyü kur: agent döngüsü dört adımda, kodun yanında çalışarak kurulur
- Kod yolu: döngüden sipariş asistanına, ekibe ve akışa tek düğmeyle geçiş
- GitHub Actions: her push'ta testler ve biçim denetimi
- `AGENTS.md`: kodlama agent'larının uyduğu proje kuralları
- Bu dosya
### Değişti
- Colab defteri stüdyodaki dört adımla başlıyor, tek bağlantıyla hem modele hem stüdyoya bağlanıyor
- Kaynak kod Prettier ile biçimlendirildi, davranış aynı

## 20 Aralık 2026, öğleden sonra
### Eklendi
- Kod görünümü: agent ve akışların Python, LangChain, LangGraph, MCP ve A2A karşılıkları, platformla iki yönlü eşleme (`eb9e4e9`)
- Kişisel MCP adresi ve Claude, Claude Code, VS Code, Cursor için bağlanma kartları (`8a6446f`)
### Düzeltildi
- Telefonda klavye, giriş formundaki şifre alanını kapatmıyor (`a7726c9`)

## 19 Aralık 2026
### Eklendi
- Hesaplar, kişisel alan, agent ekipleri, akışlar ve arayüz asistanı (`914a0ff`)
- Tek sağ panel, sonuç kartı, uygun agent'ı kendiliğinden seçme (`1ee5275`)
### Değişti
- Daralan paneller, tek yazı kutusu ve son çalışmalar (`32b8039`)
### Düzeltildi
- Aynı anda gelen model istekleri birbirini beklemiyor (`95871d6`)
- Asistan yeni öğe istenince benzer olanı değiştirmiyor (`a38e951`)
- Telefonda taşan ekip haritası ve görünmeyen onay düğmeleri (`2a2da1c`)

### İlk sürüm
- Hesapsız stüdyo, model sunucusu ve Colab (`5c4f7cc`). Stüdyo bugün `basit/` altında duruyor.
