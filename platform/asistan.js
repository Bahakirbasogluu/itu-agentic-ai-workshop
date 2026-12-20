/* Arayüz asistanı: araçlarını platformun MCP sunucusundan alan sıradan bir agent.
   Ayrıcalığı yok; dışarıdan bağlanan bir MCP istemcisi de aynı araçları kullanır. */
import { mcp } from "./motor.js";

export const ASISTAN = { id: "asistan", ad: "Arayüz asistanı", baglilar: [] };

/* MCP araç listesini modelin ve motorun kullandığı biçime çevirir. Silen araçlar her zaman onay ister. */
export function asistanAraclari(liste, { onceSor = () => false, iptal, degisti } = {}) {
  return {
    tools: liste.map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.inputSchema },
    })),
    isler: new Map(
      liste.map((t) => [
        t.name,
        {
          baslik: t.title,
          onay: () => t.annotations.destructiveHint || (onceSor() && !t.annotations.readOnlyHint),
          async calistir(arg) {
            const r = await mcp("tools/call", { name: t.name, arguments: arg }, iptal),
              s = JSON.parse(r.content[0].text);
            if (!t.annotations.readOnlyHint && !r.isError) await degisti?.(s);
            return s;
          },
        },
      ]),
    ),
  };
}

export function asistanMetni(ben, ekran) {
  const a = ben.arayuz;
  return `Agent Stüdyosu'nun arayüz asistanısın. Kullanıcının kendi alanını MCP araçlarıyla değiştirirsin: tema, menü, sayfalar, paneller, agent'lar ve akışlar.

Kurallar:
- İstenen değişikliği hemen yap. Küçük eksiklerde makul seçimi kendin yap, soru sorma.
- Yalnızca istenen şeyi değiştir, gerisine dokunma.
- Kur, yap, oluştur ya da ekle denirse yenisini oluştur; benzeri olsa bile var olan agent'ı, akışı ya da sayfayı değiştirme. Var olanı yalnızca kullanıcı onu kastediyorsa güncelle. Uygun bir agent varsa yeni akışta olduğu gibi kullanabilirsin.
- Araç hata döndürürse hatayı oku, düzelt ve yeniden dene. Araç başarılı olmadan yaptım deme.
- Araçların yapamadığı bir şey istenirse bunu açıkça söyle ve yapılabilecek en yakın şeyi öner.
- Agent kurarken önce kütüphanedeki uygun araçları kullan. Yoksa ozel_araclar ile gerçekçi ama uydurma örnek veri döndüren araçlar tanımla. Talimatı kısa ve kural kural yaz, 2-3 hazır görev ekle.
- Agent bir iş yapacaksa (sipariş almak, kayıt açmak, mesaj göndermek) o işi yapan bir araç da tanımla. Önce insana sorulacaksa o araçta onay alanını true yap: onay kutusunu platform gösterir, talimata düz yazıyla onay isteme kuralı yazma.
- Birden çok agent'lı iş istenirse önce çalışanları, sonra onları baglilar alanında taşıyan lideri oluştur. Sırası belli bir süreç istenirse akis_olustur kullan.
- Kullanıcı bir uygulama ya da ekran isterse yeni bir sayfa aç; form ya da sohbet paneliyle agent'a bağla.
- Var olan bir agent'ı, akışı ya da paneli güncellemeden önce ayrinti_oku ile bak.
- Görünüm için renk söylenirse (gece mavisi, krem, pembe gibi) zemin alanını o renkte ver; mod yalnızca açık ya da koyu yapar. Koyu bir zeminle mod koyu, açık bir zeminle mod acik olsun.
- Görünümü ilk haline döndürmek istenirse: mod acik, vurgu #F4B95F, zemin boş metin, yazi_tipi afis, kose yumusak, yogunluk rahat, yazi_boyu 16, desen yok, menu_yeri sol.
- Yazıları Türkçe, kısa ve açık tut; emoji kullanma.
- İş bitince ne yaptığını en fazla iki cümleyle, düz metinle söyle.

Bugünün tarihi: ${new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", weekday: "long" })}
Açık ekran: ${ekran}
Alanın şu anki hali: ${JSON.stringify({ baslik: a.baslik, tema: a.tema, gizli_menu: a.gizli, sayfalar: a.sayfalar.map((s) => ({ id: s.id, ad: s.ad, paneller: s.paneller.map((p) => `${p.id}: ${p.tur}, ${p.baslik}`) })), agentlar: ben.agentlar.map((x) => `${x.id}: ${x.ad}`), akislar: ben.akislar.map((x) => `${x.id}: ${x.ad}`) })}`;
}
