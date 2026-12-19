/* Giriş, kabuk, yönlendirme ve arayüz asistanı. */
import { $, agentBul, alan, benYaz, bildir, dinle, dugme, durum, el, geriAl, ikon, ikonDugme, iste, komut, temaUygula, yay, yenile, zaman } from "./ortak.js";
import { agentCalistir, mcp } from "./motor.js";
import { ASISTAN, asistanAraclari, asistanMetni } from "./asistan.js";
import { sohbetKutusu } from "./sohbet.js";
import { asistanBagla, onbellekSil, sayfaCiz } from "./paneller.js";
import { agentListesi, agentSayfasi, sohbetleriSil } from "./agentlar.js";
import { akisListesi, akisSayfasi } from "./akislar.js";
import { gecmis, mcpSayfasi, sinif, vitrin } from "./sinif.js";

const kok = $("#kok");
const VARSAYILAN = { mod: "acik", vurgu: "#F4B95F", zemin: null, yazi_tipi: "afis", kose: "yumusak", yogunluk: "rahat", yazi_boyu: 16, desen: "yok", menu_yeri: "sol" };
let icerik, acikGorunum, asistan, asistanYeri, seridim, menum;

/* ---- giriş ---- */
function girisEkrani() {
  temaUygula(VARSAYILAN); document.title = "Agent Stüdyosu | İTÜ Agentic AI Workshop";
  const oda = /[#&]oda=([\w-]{4,60})/.exec(location.hash)?.[1] || ""; let yeni = !localStorageOku("hesap-var");
  const ad = el("input", { autocomplete: "username", autocapitalize: "none", spellcheck: "false", maxlength: 24, required: true }), sifre = el("input", { type: "password", autocomplete: "new-password", minlength: 8, maxlength: 128, required: true }), kod = el("input", { autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: 60, value: oda }), hata = el("p.form-hata", { role: "alert" }), yolla = el("button.ana.genis", { type: "submit" });
  const kodAlani = alan("Oda kodu", kod, "Sahnedeki ekranda yazıyor."), adNotu = el("small", "Takma ad olabilir, gerçek adını yazman gerekmez."), sifreNotu = el("small", "En az 8 karakter. Başka yerde kullandığın bir şifreyi yazma."), sec = el(".sekmeler", { role: "tablist" });
  const ciz = () => { sec.replaceChildren(...[[true, "Hesap aç"], [false, "Giriş yap"]].map(([d, y]) => el("button", { type: "button", role: "tab", "aria-selected": String(d === yeni), onclick: () => { yeni = d; hata.textContent = ""; ciz(); } }, y))); kodAlani.hidden = !yeni || !!oda; adNotu.hidden = sifreNotu.hidden = !yeni; kod.required = yeni; sifre.autocomplete = yeni ? "new-password" : "current-password"; yolla.textContent = yeni ? "Hesabımı aç" : "Giriş yap"; };
  const form = el("form.giris-form", { onsubmit: async (e) => {
    e.preventDefault(); hata.textContent = ""; yolla.disabled = true;
    try { const ben = await iste(yeni ? "api/kayit-ol" : "api/giris", { method: "POST", govde: { ad: ad.value.trim(), parola: sifre.value, ...(yeni ? { kod: kod.value.trim() } : {}) } }); localStorageYaz("hesap-var", "1"); history.replaceState(null, "", location.pathname + "#/sayfa/ana"); await basla(ben); }
    catch (h) { hata.textContent = h.message; if (h.durum === 403 && oda) kodAlani.hidden = false; } finally { yolla.disabled = false; }
  } }, sec, el("label.alan", el("span", "Kullanıcı adı"), adNotu, ad), el("label.alan", el("span", "Şifre"), sifreNotu, sifre), kodAlani, yolla, hata);
  ciz();
  kok.className = "giris"; kok.replaceChildren(
    el("section.giris-afis", el("span.bant", "Workshop"), el("h1", "Agent Stüdyosu"), el("p", "Agent'ını kur, ekibini çalıştır, akışını çiz. Bu ekranı da bir agent değiştirsin."), afisCizimi(), el("p.giris-alt", "İTÜ Yapay Zeka Kulübü, 24 Aralık 2026")),
    el("section.giris-kap", form, el("p.soluk", "Hesabın ve yazdıkların workshop sunucusunda tutulur, workshop'tan sonra silinir. Kişisel ya da gizli bilgi yazma. ", el("a", { href: "basit/" }, "Hesapsız sade sürümü aç"))));
  ad.focus({ preventScroll: true });
}
/* Girişteki çizim: bir görev üç agent'a dağılıyor, sarı kutu insanı gösteriyor. */
function afisCizimi() {
  const N = "http://www.w3.org/2000/svg", s = document.createElementNS(N, "svg"); s.setAttribute("viewBox", "0 0 360 210"); s.setAttribute("class", "afis-cizim"); s.setAttribute("aria-hidden", "true");
  const p = (d, c) => { const x = document.createElementNS(N, "path"); x.setAttribute("d", d); x.setAttribute("class", c); s.append(x); };
  ["M180 44C180 80 60 70 60 104", "M180 44V104", "M180 44C180 80 300 70 300 104", "M60 144C60 172 180 160 180 182", "M180 144V182", "M300 144C300 172 180 160 180 182"].forEach((d, i) => p(d, "hat h" + i));
  for (const [x, y, c, i] of [[180, 24, "", "ekip"], [60, 124, "", "grafik"], [180, 124, "", "dunya"], [300, 124, "", "kalkan"], [180, 190, "insan", "el"]]) { const r = document.createElementNS(N, "rect"); for (const [k, v] of Object.entries({ x: x - 22, y: y - 20, width: 44, height: 40, rx: 6, class: "kutu " + c })) r.setAttribute(k, v); const g = ikon(i, c); for (const [k, v] of Object.entries({ x: x - 11, y: y - 11, width: 22, height: 22 })) g.setAttribute(k, v); s.append(r, g); }
  return s;
}
const localStorageOku = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, localStorageYaz = (k, v) => { try { localStorage.setItem(k, v); } catch { /* gizli pencere */ } };

/* ---- kabuk ---- */
const YERLESIK = [["agentlar", "Agent'lar", "robot"], ["akislar", "Akışlar", "akis"], ["gecmis", "Çalışmalar", "saat"], ["vitrin", "Vitrin", "vitrin"], ["mcp", "MCP", "fis"]];
function menuCiz() {
  const b = durum.ben, ad = location.hash.split("/")[1] || "sayfa", id = location.hash.split("/")[2], kokSayfa = { agent: "agentlar", akis: "akislar" }[ad] || ad;
  const link = (h, y, i, s) => el("a", { href: h, "aria-current": s ? "page" : null }, ikon(i), el("span", y));
  const sayfalar = b.arayuz.sayfalar.map((s) => link("#/sayfa/" + s.id, s.id === "ana" ? "Ana sayfa" : s.ad, s.ikon, kokSayfa === "sayfa" && (id || "ana") === s.id));
  const yerlesik = YERLESIK.filter(([k]) => !b.arayuz.gizli.includes(k)).map(([k, y, i]) => link("#/" + k, y, i, kokSayfa === k));
  menum.replaceChildren(el("a.marka", { href: "#/sayfa/ana", "aria-label": "Agent Stüdyosu, ana sayfa" }, el("span.bant", "Agent Stüdyosu")), el("nav", { "aria-label": "Menü" }, el(".menu-grup", sayfalar), el(".menu-grup", yerlesik), b.rol === "egitmen" && el(".menu-grup", link("#/sinif", "Sınıf", "sinif", kokSayfa === "sinif"))),
    dugme("Arayüz asistanı", "asistan-dugme", () => asistanAc(!kok.classList.contains("asistan-acik")), "sihir"), el(".hesap", el("span.hesap-ad", el("b", b.ad), el("small", b.rol === "egitmen" ? "Eğitmen" : "Katılımcı")), ikonDugme("Çıkış yap", "cikis", cikis)));
  $(".alt-menu").replaceChildren(...[link("#/sayfa/ana", "Ana", "ev", kokSayfa === "sayfa"), link("#/agentlar", "Agent'lar", "robot", kokSayfa === "agentlar"), link("#/akislar", "Akışlar", "akis", kokSayfa === "akislar"), dugme("Asistan", "", () => asistanAc(true), "sihir"), dugme("Menü", "", () => menum.classList.toggle("acik"), "liste")]);
}
async function cikis() { asistan?.durdur(); sohbetleriSil(); onbellekSil(); await iste("api/cikis", { method: "POST", govde: {} }).catch(() => {}); durum.ben = null; girisEkrani(); }

function gorunumKur() {
  const [, ad = "sayfa", id] = location.hash.split("/"), devam = durum.devam; durum.devam = null;
  if (ad === "agentlar") return agentListesi(asistanaYaz); if (ad === "agent") return agentSayfasi(id, devam);
  if (ad === "akislar") return akisListesi(asistanaYaz); if (ad === "akis") return akisSayfasi(id);
  if (ad === "gecmis") return gecmis(id); if (ad === "vitrin") return vitrin(); if (ad === "mcp") return mcpSayfasi(); if (ad === "sinif" && durum.ben.rol === "egitmen") return sinif();
  return sayfaCiz(id);
}
let sonHash;
function ciz(hedef) {
  if (!durum.ben) return;
  if (hedef) { const [t, a] = hedef.split(":"), h = { sayfa: "#/sayfa/" + a, panel: "#/sayfa/" + a, agent: "#/agent/" + a, akis: "#/akis/" + a, agentlar: "#/agentlar", akislar: "#/akislar" }[t]; if (h && h !== location.hash) history.pushState(null, "", h); }
  const ayni = sonHash === location.hash, ust = icerik.scrollTop; sonHash = location.hash;
  menum.classList.remove("acik"); menuCiz();
  if (acikGorunum?.birak && !ayni) acikGorunum.birak(); if (ayni && acikGorunum?.mesgul?.()) return; // çalışan akışın tuvali yarıda silinmez
  acikGorunum = gorunumKur(); icerik.replaceChildren(acikGorunum); icerik.scrollTop = ayni ? ust : 0;
  if (hedef) isaretle(hedef);
}
/* Agent'ın değiştirdiği yer kısa süre işaretlenir. */
function isaretle(hedef) {
  const [t, , p] = hedef.split(":"), e = t === "panel" ? $(`[data-panel="${CSS.escape(p)}"]`, icerik) : t === "menu" ? menum : t === "tema" ? null : icerik.firstElementChild; if (!e) return;
  e.classList.remove("degisti"); void e.offsetWidth; e.classList.add("degisti"); if (t === "panel") e.scrollIntoView({ block: "nearest", behavior: "smooth" }); setTimeout(() => e.classList.remove("degisti"), 2200);
}

/* ---- arayüz asistanı: araçlarını platformun MCP sunucusundan alan bir agent ---- */
let onceSor = localStorageOku("once-sor") === "1", mcpAraclari;
async function asistanCalistir(o) {
  mcpAraclari ||= (await mcp("tools/list", {}, o.iptal)).tools;
  const dis = asistanAraclari(mcpAraclari, { onceSor: () => onceSor, iptal: o.iptal, degisti: (s) => yenile(s.hedef) });
  return agentCalistir({ ...o, agent: ASISTAN, dis: { ...dis, sistem: asistanMetni(durum.ben, location.hash || "#/sayfa/ana") } });
}
function asistanKur() {
  const sor = el("input", { type: "checkbox", checked: onceSor, onchange: (e) => { onceSor = e.target.checked; localStorageYaz("once-sor", onceSor ? "1" : "0"); } });
  asistan = sohbetKutusu({
    tur: "asistan", hedef: "asistan", ad: "Arayüz asistanı", ipucu: "Ne değişsin?", calistir: asistanCalistir,
    oneriler: [{ ad: "Görünümü değiştir", metin: "Arayüzüme gece mavisi bir görünüm ver, vurgu rengini turkuaz yap ve köşeleri yuvarlat." }, { ad: "Sayfa yap", metin: "Bana bir sipariş sayfası yap: nereden, nereye, palet ve tarih alanları olan bir form olsun, formu gönderince Sipariş asistanı çalışsın. Yanına bu ayın siparişlerini gösteren örnek bir grafik ekle." }, { ad: "Agent kur", metin: "Kafedeki menüyü ve stokları bilen bir barista agent'ı kur. Sipariş almadan önce bana sorsun. Onunla konuşabileceğim bir sayfa da ekle." }, { ad: "Ekip kur", metin: "Etkinlik planlayan bir agent ekibi kur: biri salonu, biri bütçeyi, biri duyuruyu hazırlasın, bir lider işi dağıtsın." }],
    bos: [el("p.bos-baslik", "Bu ekranı ben değiştiririm"), el("p", "Renk, sayfa, panel, agent ya da akış iste. Platformun MCP araçlarını kullanırım, her adımı burada görürsün.")],
    ust: el("header.asistan-ust", el("span.karo", ikon("sihir")), el("h2", "Arayüz asistanı"), ikonDugme("Son değişikliği geri al", "geri", geriAl), ikonDugme("Yeni konuşma", "arti", () => asistan.sifirla()), ikonDugme("Asistanı kapat", "kapat", () => asistanAc(false)), el("label.anahtar", sor, el("span", "Her değişiklikten önce sor"))),
  });
  asistanYeri.replaceChildren(asistan.kok);
}
function asistanAc(acik, metin, yalnizYaz) {
  kok.classList.toggle("asistan-acik", acik); localStorageYaz("asistan", acik ? "1" : "0"); if (!acik) return;
  const t = $("textarea", asistanYeri); if (metin) { if (yalnizYaz) { t.value = metin; t.dispatchEvent(new Event("input")); } else return asistan.yolla(metin); } t.focus(); t.setSelectionRange(t.value.length, t.value.length);
}
const asistanaYaz = (metin, yalnizYaz) => { if (asistan.calisiyor) { asistanAc(true); return bildir("Asistan çalışıyor, bitince tekrar dene."); } asistanAc(true, metin, yalnizYaz); };
asistanBagla(asistanaYaz);

/* ---- canlı durum: duyuru, model ve dışarıdan yapılan değişiklikler ---- */
let kapatilan;
function seritCiz() {
  const c = durum.canli, l = [];
  if (c.duraklat) l.push(el(".serit.koyu", ikon("dur"), el("span", "Eğitmen modeli durdurdu. Ekrana bakalım.")));
  else if (c.acik === false) l.push(el(".serit.koyu", ikon("uyari"), el("span", "Workshop modeli kapalı. Alanını gezebilirsin, agent'lar çalışmaz.")));
  if (c.duyuru && c.duyuru.id !== kapatilan) l.push(el(".serit", ikon("megafon"), el("span", c.duyuru.metin), ikonDugme("Duyuruyu kapat", "kapat", () => { kapatilan = c.duyuru.id; seritCiz(); })));
  seridim.replaceChildren(...l);
}
async function yokla() {
  if (!durum.ben || document.hidden) return;
  try {
    const d = await iste("api/durum"), once = JSON.stringify([durum.canli.duyuru, durum.canli.duraklat, durum.canli.acik]); durum.canli = d; if (JSON.stringify([d.duyuru, d.duraklat, d.acik]) !== once) seritCiz();
    if (durum.ben && d.surum > durum.ben.surum && !asistan.calisiyor) { const odak = document.activeElement; if (icerik.contains(odak) && /TEXTAREA|INPUT/.test(odak.tagName) && odak.value) return; await yenile(); const x = durum.ben.degisiklikler[0]; if (x) bildir((x.kaynak === "mcp" ? "MCP istemcin değiştirdi. " : "Başka bir pencerede değişti. ") + x.ozet, ["Geri al", geriAl]); }
  } catch { /* bir sonraki yoklamada yeniden denenir */ }
}

async function basla(ben) {
  durum.sozluk ||= await iste("api/sozluk");
  icerik = el("main.icerik", { tabindex: -1 }); asistanYeri = el("aside.asistan", { "aria-label": "Arayüz asistanı" }); seridim = el(".seritler", { role: "status" }); menum = el("header.menu-kap");
  kok.className = "kabuk"; kok.replaceChildren(menum, el(".orta", seridim, icerik), asistanYeri, el("nav.alt-menu", { "aria-label": "Alt menü" }));
  kok.classList.toggle("asistan-acik", matchMedia("(min-width:1200px)").matches && localStorageOku("asistan") !== "0");
  if (!location.hash.startsWith("#/")) history.replaceState(null, "", location.pathname + "#/sayfa/ana");
  sonHash = null; asistanKur(); benYaz(ben); yokla();
}
dinle("ben", (hedef) => { document.title = `${durum.ben.arayuz.baslik} | Agent Stüdyosu`; ciz(hedef); });
dinle("kayit", () => { if (/^#\/(sayfa|gecmis$)/.test(location.hash) && !icerik.contains(document.activeElement?.closest("textarea,input"))) ciz(); });
dinle("durum", yokla);
dinle("oturum", () => { bildir("Oturumun kapandı. Yeniden giriş yap."); girisEkrani(); });
addEventListener("hashchange", () => ciz()); addEventListener("popstate", () => { if (sonHash !== location.hash) ciz(); });
document.addEventListener("visibilitychange", yokla); setInterval(yokla, 4000);
document.addEventListener("click", (e) => { for (const m of document.querySelectorAll("details.menu[open]")) if (!m.contains(e.target)) m.removeAttribute("open"); });

iste("api/ben").then(basla, (e) => { girisEkrani(); if (e.durum !== 401) bildir(e.message); });
