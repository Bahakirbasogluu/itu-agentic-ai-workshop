/* Sohbet kutusu, agent'ın adımlarının görünümü ve agent-to-agent haritası. */
import { $, agentBul, dugme, durum, el, ikon, ikonDugme, kayitYaz, yeniKimlik } from "./ortak.js";
import { agentCalistir, akisCalistir } from "./motor.js";

const deger = (v) => (Array.isArray(v) ? (v.length ? v.map(deger).join("\n") : "boş") : v && typeof v === "object" ? Object.entries(v).map(([k, x]) => `${k}: ${deger(x)}`).join(", ") : typeof v === "boolean" ? (v ? "evet" : "hayır") : String(v ?? ""));
export const alanListesi = (o) => el("dl.alanlar", Object.entries(o || {}).flatMap(([k, v]) => [el("dt", k), el("dd", deger(v))]));
const kisalt = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/* ---- tek bir adımın görünümü ---- */
function ogeDugumu(o, d) {
  if (o.t === "kisi") return el("li.kisi", o.metin);
  if (o.t === "dusunce") return el("li.dusunce", o.metin);
  if (o.t === "cevap") return el("li.cevap", o.metin.replace(/\*\*(.+?)\*\*/g, "$1"));
  if (o.t === "uyari") return el("li.uyari", ikon("uyari"), el("span", o.metin));
  if (o.t === "arac") {
    const kotu = o.sonuc?.hata || o.sonuc?.reddedildi, ozet = !o.sonuc ? (o.onay ? "çalışıyor" : "bekliyor") : o.sonuc.reddedildi ? "onay verilmedi" : o.sonuc.hata ? kisalt(o.sonuc.hata, 90) : o.sonuc.ozet || (o.onay?.onay ? "onaylandı" : "tamam");
    return el("li.arac" + (kotu ? ".kotu" : o.sonuc ? ".tamam" : ""), el("details", el("summary", ikon(o.baslik ? "sihir" : "alet"), el("b", o.baslik || o.ad), el("span", ozet)), el(".arac-govde", Object.keys(o.arg || {}).length ? [el("h5", "Gönderilen"), alanListesi(o.arg)] : el("p.soluk", "Parametre yok."), o.onay && el("p" + (o.onay.onay ? ".olumlu" : ".olumsuz"), o.onay.onay ? "Onayladın" : "Reddettin" + (o.onay.not ? ": " + o.onay.not : "")), o.sonuc && [el("h5", "Dönen"), alanListesi(o.sonuc)])));
  }
  if (o.t === "devir") {
    const ozet = { calisiyor: "çalışıyor", bitti: "bitirdi", hata: "bitiremedi" }[o.durum];
    const detay = el("details", { open: o.durum === "calisiyor" }, el("summary", ikon(o.ikon), el("b", o.kime), el("span", ozet)), el(".devir-govde", el("p.gorev-notu", el("b", o.kimden + " görev verdi: "), o.gorev), d.alt));
    return el("li.devir." + o.durum, detay);
  }
  if (o.t === "adim") {
    const ozet = { calisiyor: "çalışıyor", bekliyor: "sıra sende", bitti: o.sure > 400 ? `${(o.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn` : "tamam", red: "reddedildi", hata: "bitiremedi" }[o.durum] || "";
    return el("li.devir." + o.durum, el("details", { open: o.durum === "calisiyor" || o.durum === "hata" }, el("summary", ikon(o.ikon), el("b", o.ad), el("span", ozet)), el(".devir-govde", d.alt, o.cikti && !o.alt.length && el("p.cikti", o.cikti))));
  }
  return el("li");
}
/* Adımları listeye yazar; motor bu nesneyi kullanır. Kayıtlı bir çalışmayı da aynı kod çizer. */
export function izKur(kap, ogeler = [], hareket) {
  const dugum = new WeakMap(), bekleyen = new Map();
  const liste = (ust) => (ust ? dugum.get(ust).alt : kap);
  const kaydir = (b) => { const s = kap.closest(".kaydir"); if (s && s.scrollHeight - s.scrollTop - s.clientHeight < 260) s.scrollTop = s.scrollHeight; else if (!s) b?.scrollIntoView({ block: "nearest" }); };
  function cizdir(o, ust) { const d = { alt: el("ol.iz") }; dugum.set(o, d); d.li = ogeDugumu(o, d); liste(ust).append(d.li); (o.alt || []).forEach((a) => cizdir(a, o)); return d; }
  ogeler.forEach((o) => cizdir(o));
  return {
    ogeler, hareket,
    ekle(o, ust) { (ust ? ust.alt : ogeler).push(o); const d = cizdir(o, ust); kaydir(d.li); },
    degisti(o) { const d = dugum.get(o); if (!d) return; const acik = $("details", d.li)?.open, y = ogeDugumu(o, d); if (o.t === "arac") $("details", y).open = !!acik; d.li.replaceWith(y); d.li = y; },
    bekliyor(metin, ust) { const k = ust || kap; bekleyen.get(k)?.remove(); bekleyen.delete(k); if (!metin) return; const b = el("li.bekle", el("i"), metin); bekleyen.set(k, b); liste(ust).append(b); kaydir(b); },
  };
}

/* Onay ve soru kartları. Aynı anda birden çok agent sorarsa kartlar sırayla çıkar. */
export function sorKur(kap, iptal) {
  let sira = Promise.resolve();
  const kart = (govde, dugmeler, odak) => (sira = sira.then(() => new Promise((coz) => {
    if (iptal.aborted) return coz(null);
    const bitir = (v) => { iptal.removeEventListener("abort", iptalEt); k.remove(); coz(v); }, iptalEt = () => bitir(null);
    const k = el("li.sor", el(".sor-baslik", ikon("el"), "Sıra sende"), govde, el(".dugmeler", dugmeler.map(([y, s, al]) => dugme(y, s, () => bitir(al())))));
    iptal.addEventListener("abort", iptalEt); kap.append(k); k.scrollIntoView({ block: "center", behavior: "smooth" }); (odak || $("button", k)).focus({ preventScroll: true });
  })));
  return {
    async onay({ ad, arg, agent, soru }) {
      const n = el("input", { placeholder: "Reddedersen nedenini yaz", maxlength: 300, "aria-label": "Ret nedeni" });
      return (await kart([el("h4", soru || `${agent} "${ad}" işlemini yapmak istiyor`), soru ? el("p.onay-metni", arg.metin) : alanListesi(arg), n], [["Onayla", "koyu", () => ({ onay: true })], ["Reddet", "cizgili", () => ({ onay: false, not: n.value.trim() })]])) || { onay: false };
    },
    async soru({ soru, agent }) {
      const n = el("input", { maxlength: 600, "aria-label": "Cevabın", onkeydown: (e) => { if (e.key === "Enter") $("button", n.closest(".sor")).click(); } });
      return (await kart([el("h4", `${agent} soruyor`), el("p", soru), n], [["Cevapla", "koyu", () => n.value.trim() || "Cevap yok."]], n)) || "Cevap yok.";
    },
  };
}

/* ---- agent-to-agent haritası ---- */
export function haritaKur(lider, ekip) {
  const N = "http://www.w3.org/2000/svg", svg = document.createElementNS(N, "svg"), dugum = {}, cizgi = {}, calisan = {};
  svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
  const kok = el(".harita", { role: "img", "aria-label": `${lider.ad} şu agent'lara görev verebilir: ${ekip.map((a) => a.ad).join(", ")}` }, svg);
  const koy = (a, x, y, b) => { const d = el(".harita-dugum" + (b ? ".lider" : ""), el(".harita-kutu", ikon(a.ikon)), el("b", a.ad), el("span", "bekliyor")); d.style.left = x + "%"; d.style.top = y + "%"; kok.append(d); dugum[a.id] = d; };
  ekip.forEach((a, i) => { const x = ((i + 0.5) / ekip.length) * 100, p = document.createElementNS(N, "path"); p.setAttribute("d", `M50 26 C50 48 ${x} 40 ${x} 64`); p.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(p); cizgi[a.id] = p; koy(a, x, 64); });
  koy(lider, 50, 8, true);
  const yaz = (id, s, metin) => { const d = dugum[id]; if (!d) return; d.dataset.durum = s; d.lastChild.textContent = metin; };
  return {
    kok,
    sifirla() { for (const id in dugum) yaz(id, "", "bekliyor"); for (const id in cizgi) cizgi[id].dataset.yon = ""; },
    hareket(o) {
      if (o.tur === "basla") { calisan[o.agent] = (calisan[o.agent] || 0) + 1; yaz(o.agent, "calisiyor", "düşünüyor"); }
      if (o.tur === "bitti" && --calisan[o.agent] <= 0) yaz(o.agent, "bitti", "bitirdi");
      if (o.tur === "arac") yaz(o.kimden, "calisiyor", o.ad);
      if (o.tur === "devir") { yaz(o.kimden, "calisiyor", "görev verdi"); if (cizgi[o.kime]) cizgi[o.kime].dataset.yon = "gider"; }
      if (o.tur === "donus") { if (cizgi[o.kimden]) cizgi[o.kimden].dataset.yon = "gelir"; yaz(o.kime, "calisiyor", "cevabı okuyor"); }
    },
  };
}

/* ---- sohbet kutusu ---- */
/* calistir({ gorev, gecmis, iz, sor, iptal, sayac }) -> { metin, mesajlar } */
export function sohbetKutusu({ tur, hedef, ad, oneriler = [], bos, ipucu, calistir, kayit, harita, isaretler, ust, bitince }) {
  let kontrol = null, k = kayit ? { ...kayit } : null;
  const iz = el("ol.iz"), oneri = el(".oneriler"), girdi = el("textarea", { rows: 1, maxlength: 6000, placeholder: ipucu || "Bir şey yaz", "aria-label": ipucu || "Mesajın" });
  const gonder = el("button.ana.gonder", { type: "submit", "aria-label": "Gönder", title: "Gönder" }, ikon("gonder")), dur = ikonDugme("Durdur", "dur", () => kontrol?.abort(), "dur"); dur.hidden = true;
  const bosluk = el(".bos-sohbet", bos), alt = el("p.sohbet-ozet"), govde = el(".kaydir.sohbet-govde", { tabindex: 0, "aria-live": "polite" }, bosluk, iz, alt);
  let gorunum;
  const sifirla = (y) => { kontrol?.abort(); k = y ? { ...y } : null; iz.replaceChildren(); gorunum = izKur(iz, k?.ogeler || [], harita && ((o) => harita.hareket(o))); bosluk.hidden = !!k; oneri.hidden = !!k; alt.textContent = k?.token ? ozetYaz(k) : ""; harita?.sifirla(); };
  const ozetYaz = (x) => `${(x.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn, ${x.token.toLocaleString("tr-TR")} token`;
  const boy = () => { girdi.style.height = "auto"; girdi.style.height = Math.min(girdi.scrollHeight + 2, 180) + "px"; };
  const mesgul = (m) => { gonder.hidden = m; dur.hidden = !m; kok.classList.toggle("calisiyor", m); };

  async function yolla(metin) {
    metin = metin.trim(); if (!metin || kontrol) return;
    const benim = (kontrol = new AbortController()), sayac = { model: 0, arac: 0, token: 0 }, t = Date.now();
    k ||= { id: yeniKimlik(), tur, hedef, ad, baslik: metin.replace(/\s+/g, " ").slice(0, 110), sure: 0, token: 0, mesajlar: [] }; k.ogeler = gorunum.ogeler;
    bosluk.hidden = true; oneri.hidden = true; girdi.value = ""; boy(); alt.textContent = ""; harita?.sifirla(); mesgul(true);
    gorunum.ekle({ t: "kisi", metin }); govde.scrollTop = govde.scrollHeight;
    const gecmis = k.mesajlar || []; let r;
    try { r = await calistir({ gorev: metin, gecmis, iz: gorunum, sor: sorKur(iz, benim.signal), iptal: benim.signal, sayac }); k.mesajlar = r.mesajlar; k.durum = "bitti"; }
    catch (e) {
      const durdu = e.name === "AbortError"; if (!durdu && !e.durum && e.durum !== 0) console.error(e);
      gorunum.ekle({ t: "uyari", metin: durdu ? "Durdurdun." : e.message || "Beklenmeyen bir hata oldu. Tekrar dene." });
      k.mesajlar = [...gecmis, { role: "user", content: metin }, { role: "assistant", content: "(Bu görev yarıda kaldı.)" }]; k.durum = durdu ? "durdu" : "hata"; harita?.sifirla();
    } finally {
      if (kontrol === benim) { kontrol = null; mesgul(false); }
    }
    k.sure += Date.now() - t; k.token += sayac.token; if (kok.isConnected || r) { alt.textContent = ozetYaz(k); kayitYaz({ ...k, isaretler: r ? isaretler : [] }); }
    bitince?.(r, k);
  }
  const oneriCiz = (l) => oneri.replaceChildren(...l.map((o) => dugme(o.ad, "oneri", () => yolla(o.metin))));
  oneriCiz(oneriler);
  girdi.oninput = boy; girdi.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer:fine)").matches) { e.preventDefault(); yolla(girdi.value); } };
  const kok = el("section.sohbet", ust, govde, el("form.yaz", { onsubmit: (e) => { e.preventDefault(); yolla(girdi.value); } }, oneri, el(".yaz-satir", girdi, gonder, dur)));
  sifirla(k);
  return { kok, yolla, sifirla, oneriCiz, durdur: () => kontrol?.abort(), get calisiyor() { return !!kontrol; } };
}

/* Alandaki bir agent'la konuşma kutusu. */
export function agentSohbeti(agentId, { kayit, harita = true } = {}) {
  const agent = agentBul(agentId); if (!agent) return null;
  const ekip = agent.baglilar.map(agentBul).filter(Boolean), h = harita && ekip.length ? haritaKur(agent, ekip) : null;
  const s = sohbetKutusu({
    tur: "sohbet", hedef: agentId, ad: agent.ad, oneriler: agent.gorevler, kayit, harita: h, ust: h?.kok, ipucu: `${agent.ad} için bir görev yaz`, isaretler: ekip.length ? ["agent_calistir", "ekip"] : ["agent_calistir"],
    bos: [el("p.bos-baslik", agent.ad), el("p", agent.aciklama)],
    calistir: (o) => { const a = agentBul(agentId); if (!a) throw Object.assign(new Error("Bu agent silinmiş."), { durum: 404 }); return agentCalistir({ ...o, agent: a, agentlar: durum.ben.agentlar }); },
  });
  return s;
}

/* ---- akış çalıştırma: adımları listeye yazar, sonucu kaydeder ---- */
export const ADIM_IKON = { kosul: "dallan", paralel: "paralel", onay: "el", metin: "yazi", agent: "robot" };
export async function akisKos({ akis, girdi, kap, iptal, dugum }) {
  const g = izKur(kap), ogeler = new Map(), sayac = { model: 0, arac: 0, token: 0 }, t = Date.now(), hepsi = new Map();
  const gez = (l) => l.forEach((a) => { hepsi.set(a.id, a); [a.evet, a.hayir, ...(a.kollar || [])].forEach((k) => k && gez(k)); }); gez(akis.adimlar);
  let r;
  try {
    r = await akisCalistir({
      akis, girdi, agentlar: durum.ben.agentlar, iptal: iptal.signal, sayac, sor: sorKur(kap, iptal.signal),
      adimDurumu(id, d) {
        let o = ogeler.get(id); const a = hepsi.get(id);
        if (!o) { o = { t: "adim", ad: a.ad, ikon: a.tur === "agent" ? agentBul(a.agent)?.ikon || "robot" : ADIM_IKON[a.tur], alt: [] }; Object.assign(o, d); ogeler.set(id, o); g.ekle(o); }
        else { Object.assign(o, d); g.degisti(o); }
        dugum?.(id, d, o);
      },
      izAl: (id) => ({ ekle: (o, ust) => g.ekle(o, ust || ogeler.get(id)), degisti: g.degisti, bekliyor: (m, ust) => g.bekliyor(m, ust || ogeler.get(id)) }),
    });
    if (r.durum === "red") g.ekle({ t: "uyari", metin: r.metin }); else g.ekle({ t: "cevap", metin: r.metin });
  } catch (e) {
    const durdu = e.name === "AbortError"; if (!durdu && e.durum === undefined) console.error(e); iptal.abort(); // paralel kollar da dursun
    g.ekle({ t: "uyari", metin: durdu ? "Durdurdun." : e.message }); r = { durum: durdu ? "durdu" : "hata", metin: "" };
  }
  kayitYaz({ id: yeniKimlik(), tur: "akis", hedef: akis.id, ad: akis.ad, baslik: girdi.replace(/\s+/g, " ").slice(0, 110), sure: Date.now() - t, token: sayac.token, durum: r.durum, ogeler: [{ t: "kisi", metin: girdi }, ...g.ogeler], isaretler: r.durum === "bitti" || r.durum === "red" ? ["akis"] : [] });
  return { ...r, sayac, sure: Date.now() - t };
}
