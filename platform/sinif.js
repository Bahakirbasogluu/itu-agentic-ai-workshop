/* Vitrin, geçmiş, MCP bağlantısı ve eğitmen ekranı. */
import { agentBul, akisBul, alan, benYaz, bildir, dugme, durum, el, eminMisin, ikon, ikonDugme, iste, pencere, yay, zaman } from "./ortak.js";
import { izKur } from "./sohbet.js";
import { ADIMLAR } from "./paneller.js";

const yukle = (kap, is) => { is().catch((e) => kap.replaceChildren(el("p.uyari", ikon("uyari"), el("span", e.message)))); return kap; };
const ust = (b, a, ...d) => el("header.sayfa-ust", el("div", el("h1", b), a && el("p", a)), d.length > 0 && el(".dugmeler", d));

export function vitrin() {
  const liste = el(".vitrin-izgara", el("p.soluk", "Yükleniyor")), kok = el(".sayfa", ust("Vitrin", "Sınıfta paylaşılan agent'lar ve akışlar. Beğendiğini kopyala, kendine göre değiştir."), liste);
  const ciz = async () => {
    const l = await iste("api/vitrin"); if (!l.length) return liste.replaceChildren(el(".bos", ikon("vitrin"), el("p", "Henüz paylaşım yok. Bir agent'ı ya da akışı açıp paylaş simgesine bas.")));
    const kopyala = (v) => async () => { try { const r = await iste("api/vitrin/" + v.id, { method: "POST", govde: {} }); benYaz(r.ben); location.hash = "#/" + r.hedef.replace(":", "/"); bildir("Kopyalandı, artık senin."); } catch (e) { bildir(e.message); } };
    const kendi = (v) => { const [t, i] = (v.hedef || "").split(":"); return (t === "akis" ? akisBul(i) : agentBul(i)) && "#/" + t + "/" + i; };
    const kaldir = (v) => ikonDugme("Vitrinden kaldır", "cop", async () => { if (!(await eminMisin("Vitrinden kaldırılsın mı?", `"${v.ad}" artık sınıfta görünmez. Kopyalayanların kopyası kalır.`, "Kaldır"))) return; await iste("api/vitrin/" + v.id, { method: "DELETE" }).catch((e) => bildir(e.message)); ciz(); });
    liste.replaceChildren(...l.map((v) => el("article.vitrin-kart" + (v.benim ? ".benim" : ""), el("span.karo.buyuk", ikon(v.ikon)), el("div", el("h2", v.ad, v.benim && el("span.rozet", "Senin paylaşımın")), el("small", `${v.sahip}, ${v.tur === "akis" ? "akış" : v.agentlar.length > 1 ? "agent ekibi" : "agent"}, ${zaman(v.zaman)}${v.kopya ? `, ${v.kopya} kez kopyalandı` : ""}`), el("p", v.aciklama), el("p.soluk", v.adimlar ? "Adımlar: " + v.adimlar.join(", ") : v.agentlar.length > 1 ? "Ekip: " + v.agentlar.slice(1).map((a) => a.ad).join(", ") : v.agentlar[0]?.araclar.length ? "Araçlar: " + v.agentlar[0].araclar.join(", ") : "Araç kullanmıyor"), v.benim && el("p.soluk", "Sınıftaki herkes bunu kendi alanına kopyalayabilir.")),
      el(".dugmeler", v.benim ? kendi(v) && el("a.ikincil", { href: kendi(v) }, ikon("sag"), el("span", "Aç")) : dugme("Kendime kopyala", "ana", kopyala(v), "kopya"), (v.benim || durum.ben.rol === "egitmen") && kaldir(v)))));
  };
  return yukle(kok, ciz) && kok;
}

const DURUM = { bitti: "bitti", red: "reddedildi", durdu: "durduruldu", hata: "hata" };
export function gecmis(id) {
  if (!id) return el(".sayfa", ust("Son çalışmalar", "Son 40 sohbetin ve akışın. Yalnızca sen görürsün."), durum.ben.kayitlar.length ? el(".gecmis", durum.ben.kayitlar.map((k) => el("a.satir", { href: "#/gecmis/" + k.id }, el("span.karo", ikon(k.tur === "akis" ? "akis" : k.tur === "asistan" ? "sihir" : agentBul(k.hedef)?.ikon || "robot")), el("span.satir-yazi", el("b", k.baslik || k.ad), el("small", k.ad)), el("span.satir-son", el("span", zaman(k.zaman)), el("small" + (k.durum === "bitti" ? "" : ".olumsuz"), DURUM[k.durum] || ""))))) : el(".bos", ikon("saat"), el("p", "Bir agent ya da akış çalıştırınca burada listelenir.")));
  const govde = el(".gecmis-detay", el("p.soluk", "Yükleniyor"));
  yukle(govde, async () => {
    const k = await iste("api/kayit/" + encodeURIComponent(id)), iz = el("ol.iz"); izKur(iz, k.ogeler, { topla: k.tur !== "akis" });
    const devam = k.tur === "sohbet" && k.mesajlar.length && agentBul(k.hedef);
    govde.replaceChildren(ust(k.ad, `${new Date(k.zaman).toLocaleString("tr-TR")}, ${(k.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn, ${k.token.toLocaleString("tr-TR")} token`,
      devam && dugme("Sohbete devam et", "ana", () => { durum.devam = k; location.hash = "#/agent/" + k.hedef; }, "sohbet"), k.tur === "akis" && akisBul(k.hedef) && dugme("Akışı aç", "ikincil", () => (location.hash = "#/akis/" + k.hedef), "akis"),
      ikonDugme("Çalışmayı sil", "cop", async () => { if (!(await eminMisin("Çalışma silinsin mi?", "Bu kayıt kalıcı olarak silinir."))) return; await iste("api/kayit/" + k.id, { method: "DELETE" }); durum.ben.kayitlar = durum.ben.kayitlar.filter((x) => x.id !== k.id); location.hash = "#/gecmis"; })), iz);
  });
  return el(".sayfa", el("a.geri.yazili", { href: "#/gecmis" }, ikon("sol"), "Son çalışmalar"), govde);
}

export function mcpSayfasi() {
  const adres = new URL("mcp", location.origin + "/").href, yer = el("div");
  const kod = (baslik, metin) => el(".kod", el("header", el("h3", baslik), ikonDugme("Kopyala", "kopya", async () => { try { await navigator.clipboard.writeText(metin); bildir("Kopyalandı."); } catch { bildir("Kopyalanamadı, metni seçerek kopyala."); } })), el("pre", metin));
  const goster = (a) => yer.replaceChildren(a ? el("p.uyari-kutu", ikon("anahtar"), el("span", "Anahtar yalnızca şimdi görünür. Bu anahtarı bilen herkes çalışma alanını değiştirebilir, kimseyle paylaşma.")) : "", kod("Claude Code", `claude mcp add --transport http studyo ${adres} --header "Authorization: Bearer ${a || "ANAHTARIN"}"`), kod("VS Code, .vscode/mcp.json", JSON.stringify({ servers: { studyo: { type: "http", url: adres, headers: { Authorization: `Bearer ${a || "ANAHTARIN"}` } } } }, null, 2)));
  goster();
  const uret = async () => { if (durum.ben.mcpVar && !(await eminMisin("Yeni anahtar üretilsin mi?", "Eski anahtarla kurulan bağlantılar çalışmaz.", "Üret"))) return; try { const r = await iste("api/mcp-anahtar", { method: "POST", govde: {} }); durum.ben.mcpVar = true; goster(r.anahtar); bildir("Anahtar hazır."); } catch (e) { bildir(e.message); } };
  return el(".sayfa", ust("MCP", "Arayüz asistanı bu ekranı MCP araçlarıyla değiştirir. Claude Code ya da VS Code'u bağlarsan onlar da aynı araçları kullanabilir.", dugme(durum.ben.mcpVar ? "Yeni anahtar üret" : "Anahtar üret", "ana", uret, "anahtar")),
    el(".mcp-sema", [["sihir", "İstemci", "Arayüz asistanı, Claude Code, VS Code"], ["fis", "MCP sunucusu", "Araçları listeler, her isteği denetler"], ["palet", "Çalışma alanın", "Tema, sayfalar, agent'lar, akışlar"]].map(([i, b, a]) => el("div", el("span.karo.buyuk", ikon(i)), el("b", b), el("small", a)))),
    yer, el("h2.ara", `Araçlar (${durum.sozluk.komutlar.length})`), el(".komutlar", durum.sozluk.komutlar.map((k) => el("div", el("b", k.ad), el("p", k.aciklama), k.siler && el("small", "Asistan önce sana sorar")))));
}

export function sinif() {
  const kok = el(".sayfa"), say = el(".sinif-ozet"), tablo = el(".tablo-kap"), metin = el("input", { maxlength: 240, placeholder: "Herkesin ekranında görünür", value: durum.canli.duyuru?.metin || "" });
  const yolla = async (yol, govde) => { try { const r = await iste("api/sinif/" + yol, { method: "POST", govde }); await ciz(); yay("durum"); return r; } catch (e) { bildir(e.message); } };
  const durdurDugme = el("button.ikincil", { type: "button" });
  async function ciz() {
    const s = await iste("api/sinif"), k = s.kisiler.filter((x) => x.rol !== "egitmen"), canli = k.filter((x) => Date.now() - x.son < 300_000).length;
    durdurDugme.replaceChildren(ikon(s.duraklat ? "oynat" : "dur"), s.duraklat ? "Modeli aç" : "Modeli durdur"); durdurDugme.onclick = () => yolla("duraklat", { duraklat: !s.duraklat }); durdurDugme.classList.toggle("uyarili", s.duraklat);
    say.replaceChildren(el("p.buyuk-yazi", `${k.length} kişi, ${canli} tanesi son beş dakikada çalıştı. ${s.kullanilan.toLocaleString("tr-TR")} / ${s.toplam.toLocaleString("tr-TR")} model isteği kullanıldı.`),
      el("ol.ilerleme", ADIMLAR.map(([id, ad]) => { const n = k.filter((x) => x.ilerleme.includes(id)).length, c = el("i"); c.style.width = (k.length ? (n / k.length) * 100 : 0) + "%"; return el("li", el("span", ad), el("span.cubuk", c), el("b", `${n} / ${k.length}`)); })));
    tablo.replaceChildren(el("table", el("thead", el("tr", ["Kullanıcı", "Tamamlanan", "İstek", "Son işlem", ""].map((x) => el("th", { scope: "col" }, x)))), el("tbody", k.sort((a, b) => b.son - a.son).map((x) => el("tr", el("td", x.ad), el("td", `${ADIMLAR.filter(([i]) => x.ilerleme.includes(i)).length} / ${ADIMLAR.length}`), el("td", String(x.istek)), el("td", zaman(x.son)), el("td", dugme("Yeni şifre", "baglanti", async () => { if (!(await eminMisin("Yeni şifre verilsin mi?", `${x.ad} açık oturumlarından çıkar ve yeni şifreyle girer.`, "Şifre üret"))) return; const r = await yolla("sifre", { ad: x.ad }); if (r) pencere("Yeni şifre", [el("p", `${x.ad} için:`), el("p.sifre", r.parola), el("p.soluk", "Pencereyi kapatınca bir daha görünmez.")], [["Tamam", "ana"]]); })))))));
  }
  kok.append(ust("Sınıf", "Katılımcıların ilerlemesi. Sohbetlerini ve agent'larını göremezsin.", durdurDugme), el("form.duyuru-yaz", { onsubmit: async (e) => { e.preventDefault(); if (await yolla("duyuru", { metin: metin.value })) bildir(metin.value.trim() ? "Duyuru gönderildi." : "Duyuru kaldırıldı."); } }, alan("Duyuru", metin), el("button.ana", { type: "submit" }, ikon("megafon"), "Gönder"), dugme("Kaldır", "ikincil", () => { metin.value = ""; yolla("duyuru", { metin: "" }); })), say, tablo);
  yukle(say, ciz); const z = setInterval(() => { if (!kok.isConnected) return clearInterval(z); if (!document.hidden) ciz().catch(() => {}); }, 5000);
  return kok;
}
