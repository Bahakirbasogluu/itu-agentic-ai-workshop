/* Akış listesi ve akış tuvali. Adımlar yukarıdan aşağı kendiliğinden yerleşir; artı düğmesi araya adım ekler. */
import { agentBul, akisBul, alan, dugme, durum, el, eminMisin, ikon, ikonDugme, komut, pencere, telefon, tercih } from "./ortak.js";
import { ADIM_IKON, akisKos } from "./sohbet.js";
import { paylas } from "./agentlar.js";

const W = 236, H = 74, GY = 58, GX = 40, SVG = "http://www.w3.org/2000/svg";
const TUR = { agent: ["Agent", "Bir agent'a görev verir"], kosul: ["Koşul", "Evet ve hayır kollarına ayrılır"], paralel: ["Aynı anda", "Kolları aynı anda çalıştırır"], onay: ["İnsan onayı", "Sana sorar, reddedersen akış durur"], metin: ["Metin", "Önceki çıktılardan metin kurar"] };

export function akisListesi(asistanaYaz) {
  const yeni = async () => { const r = await komut("akis_olustur", { ad: `Yeni akış ${durum.ben.akislar.length + 1}`, adimlar: [{ tur: "agent", ad: "İlk adım", agent: durum.ben.agentlar[0]?.id, metin: "{{girdi}}" }] }); if (r) location.hash = "#/" + r.hedef.replace(":", "/"); };
  const mini = (l) => el("span.mini", l.map((a) => el("span.mini-adim" + (a.tur === "paralel" || a.tur === "kosul" ? ".dal" : ""), { title: a.ad }, ikon(a.tur === "agent" ? agentBul(a.agent)?.ikon || "robot" : ADIM_IKON[a.tur]))));
  return el(".sayfa", el("header.sayfa-ust", el("div", el("h1", "Akışlar"), el("p", "Agent'ları, koşulları ve onayları sıraya koy.")), el(".dugmeler", dugme("Asistana kurdur", "ana", () => asistanaYaz("Şu işi yapan bir akış kur: ", true), "sihir"), durum.ben.agentlar.length > 0 && dugme("Boş akış", "ikincil", yeni, "arti"))),
    durum.ben.akislar.length ? el(".akis-listesi", durum.ben.akislar.map((a) => el("a.akis-kart", { href: "#/akis/" + a.id }, el("span", el("b", a.ad), el("p", a.aciklama)), mini(a.adimlar)))) : el(".bos", ikon("akis"), el("p", "Henüz akışın yok. Asistana yapılacak işi anlat ya da boş akışla başla.")));
}

const sade = (l) => l.map(({ id, evet, hayir, kollar, ...a }) => ({ ...a, ...(evet ? { evet: sade(evet), hayir: sade(hayir) } : {}), ...(kollar ? { kollar: kollar.map(sade) } : {}) }));
const dallar = (a) => (a.tur === "kosul" ? [a.evet, a.hayir] : a.tur === "paralel" ? a.kollar : null);
const gez = (l, f) => l.forEach((a, i) => { f(a, l, i); dallar(a)?.forEach((d) => gez(d, f)); });

/* Adımların yerini hesaplar: düğümler, çizgiler ve artı düğmeleri. */
function yerlestir(adimlar) {
  const d = [], c = [], e = [];
  const en = (l) => Math.max(W, ...l.map((a) => { const k = dallar(a); return k ? k.reduce((t, x) => t + en(x) + GX, -GX) : W; }));
  function koy(l, x, y, ilk, dal) {
    let nereden = ilk; // { x, y, id }
    l.forEach((a, i) => {
      c.push({ ...nereden, x2: x, y2: y, kime: a.id }); e.push({ x, y: y - GY / 2, liste: l, sira: i, dal });
      d.push({ a, x: x - W / 2, y }); nereden = { x, y: y + H, kimden: a.id };
      const k = dallar(a);
      if (k) {
        const g = k.map(en), top = g.reduce((t, w) => t + w + GX, -GX), y2 = y + H + GY + 14; let bx = x - top / 2, alt = y2; const uc = [];
        k.forEach((dl, n) => { const cx = bx + g[n] / 2; bx += g[n] + GX; const etiket = a.tur === "kosul" ? (n ? "Hayır" : "Evet") : null; const s = koy(dl, cx, y2, { x, y: y + H, kimden: a.id, etiket, dalNo: n }, true); uc.push(s); alt = Math.max(alt, s.y); });
        const by = alt + GY / 2 + 10;
        uc.forEach((s, n) => { if (!k[n].length) { e.push({ x: s.gx, y: y2 + 6, liste: k[n], sira: 0, dal: true }); c.push({ x, y: y + H, x2: s.gx, y2: y2 - 8, kimden: a.id, etiket: s.etiket, dalNo: n }); c.push({ x: s.gx, y: y2 - 8, x2: x, y2: by, kimden: a.id, dalNo: n }); } else { e.push({ x: s.x, y: s.y + 18, liste: k[n], sira: k[n].length, dal: true }); c.push({ ...s, x2: x, y2: by, birlesme: true }); } });
        nereden = { x, y: by, kimden: a.id, birlesti: true };
      }
      y = nereden.y + GY;
    });
    return l.length ? nereden : { ...ilk, gx: x, y: y - GY / 2 };
  }
  const gen = en(adimlar) + 80, s = koy(adimlar, gen / 2, 46 + GY, { x: gen / 2, y: 46, kimden: "girdi" }), alt = (adimlar.length ? s.y : 46) + GY;
  c.push({ x: gen / 2, y: adimlar.length ? s.y : 46, x2: gen / 2, y2: alt, kimden: s.kimden, birlesti: s.birlesti, kime: "son" }); e.push({ x: gen / 2, y: alt - GY / 2, liste: adimlar, sira: adimlar.length });
  return { d, c, e, gen, boy: alt + 60, alt };
}

let olcek = 1;
export function akisSayfasi(id, kayitGirdi) {
  const f = akisBul(id); if (!f) return el(".bos", ikon("akis"), el("p", "Bu akış artık yok."), el("a", { href: "#/akislar" }, "Akış listesine dön"));
  let adimlar = structuredClone(f.adimlar), secili = null, kontrol = null, sekme = "calistir"; const durumlar = new Map();
  const tuval = el(".tuval"), alanim = el(".tuval-kaydir", { tabindex: 0, "aria-label": "Akış tuvali" }, tuval), yan = el("section.akis-yan");
  const girdi = el("textarea", { rows: telefon() ? 3 : 5, maxlength: 6000, value: kayitGirdi || f.ornek, "aria-label": "Akışın girdisi" }), iz = el("ol.iz"), ozet = el("p.soluk");
  const calis = dugme("Çalıştır", "ana", calistir, "oynat"), dur = dugme("Durdur", "ikincil", () => kontrol?.abort(), "dur"); dur.hidden = true;

  async function kaydet(yeniSecim) {
    const r = await komut("akis_guncelle", { akis: id, adimlar: sade(adimlar) }, true);
    adimlar = structuredClone(akisBul(id).adimlar); durumlar.clear(); if (yeniSecim !== undefined) secili = yeniSecim; ciz(); if (!r) yanCiz(); return r;
  }
  const adVer = (t) => { const adlar = new Set(); gez(adimlar, (a) => adlar.add(a.ad.toLocaleLowerCase("tr"))); let n = 1, a = t; while (adlar.has(a.toLocaleLowerCase("tr"))) a = `${t} ${++n}`; return a; };
  async function ekle({ liste, sira, dal }) {
    if (kontrol) return; let tur;
    await new Promise((coz) => { const p = pencere("Adım ekle", el(".secenekler", Object.entries(TUR).filter(([t]) => !dal || !["kosul", "paralel"].includes(t)).map(([t, [y, a]]) => el("button.secenek", { type: "button", onclick: (e) => { tur = t; e.currentTarget.closest("dialog").querySelector("header button").click(); } }, el("span.karo", ikon(ADIM_IKON[t])), el("span", el("b", y), el("small", a)))))); p.then(coz); });
    if (!tur) return;
    const ag = durum.ben.agentlar[0]?.id, ad = adVer(TUR[tur][0] + " adımı"), y = { agent: { agent: ag, metin: sira ? "{{onceki}}" : "{{girdi}}" }, kosul: { kosul_turu: "yapay_zeka", deger: "Metin olumlu mu?", evet: [], hayir: [] }, onay: { metin: "Devam edilsin mi?" }, metin: { metin: "{{onceki}}" }, paralel: {} }[tur];
    if (tur === "paralel") y.kollar = [1, 2].map((n) => [{ tur: "agent", ad: adVer(`Kol ${n}`), agent: ag, metin: "{{onceki}}" }]);
    liste.splice(sira, 0, { tur, ad, ...y }); sekme = "adim"; yanAc(true); await kaydet(ad); yanCiz();
  }

  function ciz() {
    const y = yerlestir(adimlar), svg = document.createElementNS(SVG, "svg"); svg.setAttribute("width", y.gen); svg.setAttribute("height", y.boy); svg.setAttribute("aria-hidden", "true");
    const parca = [svg];
    for (const c of y.c) {
      const p = document.createElementNS(SVG, "path"), o = (c.y + c.y2) / 2; p.setAttribute("d", c.x === c.x2 ? `M${c.x} ${c.y}V${c.y2}` : `M${c.x} ${c.y}C${c.x} ${o} ${c.x2} ${o} ${c.x2} ${c.y2}`);
      const hedef = durumlar.get(c.kime)?.durum, k = durumlar.get(c.kimden), kapali = k?.secilen && c.dalNo !== undefined && (c.dalNo === 0 ? "evet" : "hayir") !== k.secilen;
      p.setAttribute("class", kapali ? "kapali" : hedef === "calisiyor" || hedef === "bekliyor" ? "akiyor" : hedef || (k?.durum === "bitti" && !c.birlesti) ? "gecti" : ""); svg.append(p);
      if (c.etiket) { const e = el("span.dal-etiket" + (kapali ? ".kapali" : ""), c.etiket); e.style.left = (c.x + c.x2) / 2 + "px"; e.style.top = o + "px"; parca.push(e); }
    }
    const uc = (metin, i, ust) => { const u = el("span.uc", ikon(i), metin); u.style.left = y.gen / 2 + "px"; u.style.top = ust + "px"; return u; };
    parca.push(uc("Girdi", "mail", 10), uc("Sonuç", "bayrak", y.alt));
    for (const { a, x, y: t } of y.d) {
      const d = durumlar.get(a.id), ag = a.tur === "agent" && agentBul(a.agent);
      const b = el(`button.dugum.${a.tur}`, { type: "button", "data-durum": d?.durum, "aria-pressed": String(secili === a.ad), onclick: () => { secili = a.ad; sekme = "adim"; yanAc(true); ciz(); yanCiz(); if (matchMedia("(max-width:900px)").matches) yan.scrollIntoView({ behavior: "smooth" }); } },
        el("span.karo", ikon(a.tur === "agent" ? ag?.ikon || "uyari" : ADIM_IKON[a.tur])), el("span.dugum-yazi", el("b", a.ad), el("small", d ? { calisiyor: "çalışıyor", bekliyor: "sıra sende", bitti: a.tur === "kosul" ? d.cikti : "bitti", red: "reddedildi", hata: "hata" }[d.durum] : a.tur === "agent" ? ag?.ad || "Agent silinmiş" : a.tur === "kosul" ? (a.kosul_turu === "icerir" ? `"${a.deger}" geçiyor mu?` : a.deger) : a.tur === "onay" ? "İnsan onayı" : a.tur === "paralel" ? "Aynı anda çalışır" : "Metin")));
      b.style.left = x + "px"; b.style.top = t + "px"; parca.push(b);
    }
    for (const e of y.e) { const b = ikonDugme("Araya adım ekle", "arti", () => ekle(e), "arti"); b.style.left = e.x + "px"; b.style.top = e.y + "px"; parca.push(b); }
    tuval.replaceChildren(...parca); tuval.style.width = y.gen + "px"; tuval.style.height = y.boy + "px"; tuval.style.zoom = olcek;
  }

  function adimAyari() {
    let a, liste, sira; gez(adimlar, (x, l, i) => { if (x.ad === secili) { a = x; liste = l; sira = i; } });
    if (!a) return el("p.soluk", "Ayarlarını görmek için tuvalde bir adıma dokun.");
    const d = durumlar.get(a.id), onceki = []; gez(adimlar, (x) => x !== a && onceki.push(x.ad));
    const metin = (etiket, ad, not, satir = 4) => { const t = el("textarea", { rows: satir, maxlength: ad === "deger" ? 300 : 2000, value: a[ad] || "", onchange: (e) => { a[ad] = e.target.value; kaydet(); } }); return [alan(etiket, t, not), ad === "metin" && a.tur !== "onay" && el(".parcalar", el("small", "Ekle:"), ["girdi", "onceki", ...onceki].map((o) => dugme({ girdi: "Girdi", onceki: "Önceki çıktı" }[o] || o, "parca", () => { t.setRangeText(`{{${o}}}`, t.selectionStart, t.selectionEnd, "end"); t.dispatchEvent(new Event("change")); })))]; };
    const sil = async () => { if (!dallar(a)?.some((k) => k.length) || (await eminMisin("Adım silinsin mi?", "Kollarındaki adımlar da silinir."))) { liste.splice(sira, 1); await kaydet(null); yanCiz(); } };
    const tasi = async (n) => { liste.splice(sira, 1); liste.splice(sira + n, 0, a); await kaydet(); yanCiz(); };
    return el(".form", el(".bolum-ust", el("h3", TUR[a.tur][0]), el(".dugmeler", sira > 0 && ikonDugme("Yukarı taşı", "yukari", () => tasi(-1)), sira < liste.length - 1 && ikonDugme("Aşağı taşı", "asagiok", () => tasi(1)), ikonDugme("Adımı sil", "cop", sil))),
      alan("Adı", el("input", { maxlength: 60, value: a.ad, onchange: async (e) => { const y = e.target.value.trim(); if (!y) return; const eski = a.ad; a.ad = y; gez(adimlar, (x) => { for (const k of ["metin", "deger"]) if (x[k]) x[k] = x[k].replaceAll(`{{${eski}}}`, `{{${y}}}`); }); await kaydet(y); yanCiz(); } })),
      a.tur === "agent" && [alan("Agent", el("select", { onchange: (e) => { a.agent = e.target.value; kaydet(); } }, !agentBul(a.agent) && el("option", { value: "" }, "Agent silinmiş, yenisini seç"), durum.ben.agentlar.map((x) => el("option", { value: x.id, selected: x.id === a.agent }, x.ad)))), metin("Görevi", "metin", "Agent yalnızca bu metni görür.", 6)],
      a.tur === "kosul" && [alan("Nasıl karar verilsin?", el("select", { onchange: (e) => { a.kosul_turu = e.target.value; kaydet(); } }, [["icerir", "Önceki çıktıda kelime ara (kod)"], ["yapay_zeka", "Soruyu modele sor (yapay zeka)"]].map(([v, y]) => el("option", { value: v, selected: v === a.kosul_turu }, y)))), metin(a.kosul_turu === "icerir" ? "Aranacak kelime" : "Evet ya da hayır sorusu", "deger", null, 2)],
      a.tur === "onay" && metin("Sana ne sorulsun?", "metin", null, 2), a.tur === "metin" && metin("Metin", "metin", null, 6),
      a.tur === "paralel" && [el("p.soluk", "Kolların çıktıları birleşip sonraki adıma gider."), a.kollar.length < 4 && dugme("Kol ekle", "ikincil", async () => { a.kollar.push([{ tur: "agent", ad: adVer(`Kol ${a.kollar.length + 1}`), agent: durum.ben.agentlar[0]?.id, metin: "{{onceki}}" }]); await kaydet(); yanCiz(); }, "arti"), a.kollar.length > 2 && dugme("Son kolu sil", "ikincil", async () => { a.kollar.pop(); await kaydet(); yanCiz(); }, "cop")],
      d?.cikti && [el("h3", "Son çıktısı"), el("p.cikti", d.cikti)]);
  }
  function yanCiz() {
    yan.replaceChildren(el("header.yan-ust", el(".sekmeler", { role: "tablist" }, [["calistir", "Çalıştır"], ["adim", "Adım"]].map(([k, y]) => el("button", { type: "button", role: "tab", "aria-selected": String(k === sekme), onclick: () => { sekme = k; yanCiz(); } }, y))), ikonDugme("Paneli kapat", "kapat", () => yanAc(false))),
      sekme === "adim" ? el(".sekme-govde.kaydir", adimAyari()) : el(".sekme-govde.kaydir", alan("Girdi", girdi), el(".dugmeler", calis, dur), iz, ozet));
  }
  async function calistir() {
    const metin = girdi.value.trim(); if (kontrol || !metin) return; kontrol = new AbortController(); calis.hidden = true; dur.hidden = false; ozet.textContent = ""; iz.replaceChildren(); durumlar.clear(); ciz(); kok.classList.add("calisiyor");
    const r = await akisKos({ akis: { ...f, ...akisBul(id), adimlar }, girdi: metin, kap: iz, iptal: kontrol, dugum: (d, x) => { durumlar.set(d, { ...durumlar.get(d), ...x }); ciz(); if (x.durum === "calisiyor" || x.durum === "bekliyor") { const b = tuval.querySelector(`[data-durum="${x.durum}"]:not(.paralel)`), y = b && b.offsetTop * olcek, h = alanim.clientHeight; if (b && (y < alanim.scrollTop || y + 90 > alanim.scrollTop + h)) alanim.scrollTo({ top: y - h / 2, behavior: "smooth" }); } } });
    kontrol = null; calis.hidden = false; dur.hidden = true; kok.classList.remove("calisiyor"); ozet.textContent = `${(r.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn, ${r.sayac.model} model çağrısı, ${r.sayac.token.toLocaleString("tr-TR")} token`;
  }
  const buyut = (n) => { olcek = Math.min(1.4, Math.max(0.5, Math.round((olcek + n) * 10) / 10)); tuval.style.zoom = olcek; };
  if (matchMedia("(max-width:900px)").matches && olcek === 1) olcek = 0.7;
  ciz(); yanCiz();
  requestAnimationFrame(() => { alanim.scrollLeft = (alanim.scrollWidth - alanim.clientWidth) / 2; });
  const panelDugme = dugme("Çalıştır ve düzenle", "ikincil", () => yanAc(!kok.classList.contains("acik")), "oynat"), yanAc = (v, yaz = true) => { kok.classList.toggle("acik", v); panelDugme.setAttribute("aria-pressed", String(v)); if (yaz) tercih.yaz("akis-yan", v ? "1" : "0"); };
  const kok = el(".akis-sayfa", el(".tuval-kap", alanim, el(".yakinlas", ikonDugme("Uzaklaştır", "eksib", () => buyut(-0.1)), ikonDugme("Yakınlaştır", "artib", () => buyut(0.1)))), yan);
  yanAc(tercih.al("akis-yan", "1") === "1" || matchMedia("(max-width:900px)").matches, false);
  kok.sol = [el("span.karo", ikon(f.ikon)), el("div", el("h1", f.ad), el("p", f.aciklama))];
  kok.eylem = [panelDugme, ikonDugme("Vitrinde paylaş", "paylas", () => paylas("akis", id)), ikonDugme("Akışı sil", "cop", async () => { if ((await eminMisin("Akış silinsin mi?", `"${f.ad}" silinir.`)) && (await komut("akis_sil", { akis: id }, true))) location.hash = "#/akislar"; })];
  kok.birak = () => kontrol?.abort(); kok.mesgul = () => !!kontrol;
  return kok;
}
