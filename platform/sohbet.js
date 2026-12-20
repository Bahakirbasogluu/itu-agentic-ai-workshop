/* Sohbet kutusu, agent'ın adımlarının görünümü ve agent-to-agent haritası. */
import {
  $,
  agentBul,
  aracAvatar,
  avatar,
  baslikBul,
  bildir,
  cikar,
  detayDegistir,
  dugme,
  durum,
  el,
  gecisle,
  ikon,
  ikonDugme,
  kayitYaz,
  telefon,
  yeniKimlik,
} from "./ortak.js";
import { agentCalistir, akisCalistir } from "./motor.js";

const deger = (v) =>
  Array.isArray(v)
    ? v.length
      ? v.map(deger).join("\n")
      : "boş"
    : v && typeof v === "object"
      ? Object.entries(v)
          .map(([k, x]) => `${k}: ${deger(x)}`)
          .join(", ")
      : typeof v === "boolean"
        ? v
          ? "evet"
          : "hayır"
        : String(v ?? "");
export const alanListesi = (o) =>
  el(
    "dl.alanlar",
    Object.entries(o || {}).flatMap(([k, v]) => [el("dt", k), el("dd", deger(v))]),
  );
const kisalt = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/* ---- tek bir adımın görünümü ---- */
function ogeDugumu(o, d) {
  if (o.t === "kisi") return el("li.kisi", o.metin);
  if (o.t === "dusunce") return el("li.dusunce", o.metin);
  if (o.t === "cevap") return el("li.cevap", o.metin.replace(/\*\*(.+?)\*\*/g, "$1"));
  if (o.t === "sonuc") return sonucKarti(o.metin, "li");
  if (o.t === "uyari") return el("li.uyari", ikon("uyari"), el("span", o.metin));
  if (o.t === "arac") {
    const kotu = o.sonuc?.hata || o.sonuc?.reddedildi,
      ozet = !o.sonuc
        ? o.onay
          ? "çalışıyor"
          : "bekliyor"
        : o.sonuc.reddedildi
          ? "onay verilmedi"
          : o.sonuc.hata
            ? kisalt(o.sonuc.hata, 90)
            : o.sonuc.ozet || (o.onay?.onay ? "onaylandı" : "tamam");
    return el(
      "li.arac" + (kotu ? ".kotu" : o.sonuc ? ".tamam" : ""),
      el(
        "details",
        el(
          "summary",
          o.baslik ? avatar({ ikon: "sihir" }, "mini") : aracAvatar(o.ad, "mini"),
          el("b", o.baslik || o.ad),
          el("span", ozet),
        ),
        el(
          ".arac-govde",
          Object.keys(o.arg || {}).length
            ? [el("h5", "Gönderilen"), alanListesi(o.arg)]
            : el("p.soluk", "Parametre yok."),
          o.onay &&
            el(
              "p" + (o.onay.onay ? ".olumlu" : ".olumsuz"),
              o.onay.onay ? "Onayladın" : "Reddettin" + (o.onay.not ? ": " + o.onay.not : ""),
            ),
          o.sonuc && [el("h5", "Dönen"), alanListesi(o.sonuc)],
        ),
      ),
    );
  }
  if (o.t === "devir") {
    const ozet = { calisiyor: "çalışıyor", bitti: "bitirdi", hata: "bitiremedi" }[o.durum];
    const detay = el(
      "details",
      { open: o.durum === "calisiyor" },
      el("summary", avatar(o, "mini"), el("b", o.kime), el("span", ozet)),
      el(".devir-govde", el("p.gorev-notu", el("b", o.kimden + " görev verdi: "), o.gorev), d.alt),
    );
    return el("li.devir." + o.durum, detay);
  }
  if (o.t === "adim") {
    const ozet =
      {
        calisiyor: "çalışıyor",
        bekliyor: "sıra sende",
        bitti: o.sure > 400 ? `${(o.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn` : "tamam",
        red: "reddedildi",
        hata: "bitiremedi",
      }[o.durum] || "";
    return el(
      "li.devir." + o.durum,
      el(
        "details",
        { open: o.durum === "calisiyor" || o.durum === "hata" },
        el("summary", avatar(o, "mini"), el("b", o.ad), el("span", ozet)),
        el(".devir-govde", d.alt, o.cikti && !o.alt.length && el("p.cikti", o.cikti)),
      ),
    );
  }
  return el("li");
}
/* Akışın ve formun vardığı sonuç: ara adımlardan ayrı, kopyalanabilir bir kart. */
export function sonucKarti(metin, etiket = "div") {
  const yazi = String(metin || "").replace(/\*\*(.+?)\*\*/g, "$1");
  const kopyala = ikonDugme("Sonucu kopyala", "kopya", async () => {
    try {
      await navigator.clipboard.writeText(yazi);
      bildir("Sonuç kopyalandı.");
    } catch {
      bildir("Kopyalanamadı, metni seçerek kopyala.");
    }
  });
  return el(etiket + ".sonuc", el("header", el("span.sonuc-baslik", ikon("bayrak"), "Sonuç"), kopyala), el("p", yazi));
}
/* Adımları listeye yazar; motor bu nesneyi kullanır. Kayıtlı bir çalışmayı da aynı kod çizer.
   topla: agent'ın ara adımları tek bir başlık altında durur, iş bitince kapanır. */
export function izKur(kap, ogeler = [], { hareket, topla } = {}) {
  const dugum = new WeakMap(),
    bekleyen = new Map();
  let grup = null;
  const ARA = ["dusunce", "arac", "devir"];
  const grupBitir = (kay) => {
    if (!grup) return;
    grup.ozet.textContent = `${grup.sayi} adımda tamamlandı`;
    if (kay) detayDegistir(grup.kok.firstChild, false);
    else grup.kok.firstChild.open = false;
    grup.kok.classList.remove("suruyor");
    grup = null;
  };
  function grupAl() {
    if (grup) return grup;
    const liste = el("ol.iz"),
      ozet = el("span", "Çalışıyor"),
      kok = el("li.adimlar.suruyor", el("details", { open: true }, el("summary", ozet, ikon("asagi")), liste));
    kap.append(kok);
    return (grup = { kok, liste, ozet, sayi: 0 });
  }
  const liste = (ust, t) => (ust ? dugum.get(ust).alt : topla && ARA.includes(t) ? grupAl().liste : kap);
  const kaydir = (b) => {
    const s = kap.closest(".kaydir");
    if (s && s.scrollHeight - s.scrollTop - s.clientHeight < 260) s.scrollTop = s.scrollHeight;
    else if (!s) b?.scrollIntoView({ block: "nearest" });
  };
  function cizdir(o, ust) {
    if (!ust && topla && !ARA.includes(o.t)) grupBitir(canli);
    const d = { alt: el("ol.iz") };
    dugum.set(o, d);
    d.li = ogeDugumu(o, d);
    liste(ust, o.t).append(d.li);
    if (!ust && grup && o.t !== "dusunce" && ARA.includes(o.t)) grup.sayi++;
    (o.alt || []).forEach((x) => cizdir(x, o));
    return d;
  }
  let canli = false;
  ogeler.forEach((o) => cizdir(o));
  grupBitir();
  canli = true;
  return {
    ogeler,
    hareket,
    ekle(o, ust) {
      (ust ? ust.alt : ogeler).push(o);
      const d = cizdir(o, ust);
      d.li.classList.add("gir");
      kaydir(d.li);
    },
    degisti(o) {
      const d = dugum.get(o);
      if (!d) return;
      const acik = $("details", d.li)?.open,
        y = ogeDugumu(o, d);
      if (o.t === "arac") $("details", y).open = !!acik;
      d.li.replaceWith(y);
      d.li = y;
    },
    bekliyor(metin, ust) {
      const k = ust || kap;
      bekleyen.get(k)?.remove();
      bekleyen.delete(k);
      if (!metin) return;
      const b = el("li.bekle", el("span", metin));
      bekleyen.set(k, b);
      (ust ? dugum.get(ust).alt : kap).append(b);
      kaydir(b);
    },
  };
}

/* Onay ve soru kartları. Aynı anda birden çok agent sorarsa kartlar sırayla çıkar. */
export function sorKur(kap, iptal) {
  let sira = Promise.resolve();
  const kart = (govde, dugmeler, odak) =>
    (sira = sira.then(
      () =>
        new Promise((coz) => {
          if (iptal.aborted) return coz(null);
          const bitir = (v) => {
              iptal.removeEventListener("abort", iptalEt);
              cikar(k);
              coz(v);
            },
            iptalEt = () => bitir(null);
          const k = el(
            "li.sor",
            el(".sor-baslik", ikon("el"), "Sıra sende"),
            govde,
            el(
              ".dugmeler",
              dugmeler.map(([y, s, al]) => dugme(y, s, () => bitir(al()))),
            ),
          );
          iptal.addEventListener("abort", iptalEt);
          kap.append(k);
          k.scrollIntoView({ block: telefon() ? "end" : "center", behavior: "smooth" });
          if (!telefon()) (odak || $("button", k)).focus({ preventScroll: true }); // telefonda klavye kendiliğinden açılmasın, düğmeler görünsün
        }),
    ));
  return {
    async onay({ ad, arg, agent, soru }) {
      const n = el("input", { placeholder: "Reddedersen nedenini yaz", maxlength: 300, "aria-label": "Ret nedeni" });
      return (
        (await kart(
          [
            el("h4", soru || `${agent} "${ad}" işlemini yapmak istiyor`),
            soru ? el("p.onay-metni", arg.metin) : alanListesi(arg),
            n,
          ],
          [
            ["Onayla", "koyu", () => ({ onay: true })],
            ["Reddet", "cizgili", () => ({ onay: false, not: n.value.trim() })],
          ],
        )) || { onay: false }
      );
    },
    async soru({ soru, agent }) {
      const n = el("input", {
        maxlength: 600,
        "aria-label": "Cevabın",
        onkeydown: (e) => {
          if (e.key === "Enter") $("button", n.closest(".sor")).click();
        },
      });
      return (
        (await kart(
          [el("h4", `${agent} soruyor`), el("p", soru), n],
          [["Cevapla", "koyu", () => n.value.trim() || "Cevap yok."]],
          n,
        )) || "Cevap yok."
      );
    },
  };
}

/* ---- agent-to-agent haritası ---- */
export function haritaKur(lider, ekip) {
  const N = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(N, "svg"),
    dugum = {},
    cizgi = {},
    calisan = {};
  svg.setAttribute("viewBox", "0 0 100 40");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const kur = (a, b) =>
    (dugum[a.id] = el(
      ".harita-dugum" + (b ? ".lider" : ""),
      avatar(a, "harita-kutu"),
      el("b", a.ad),
      el("span", "bekliyor"),
    ));
  ekip.forEach((a, i) => {
    const x = ((i + 0.5) / ekip.length) * 100,
      p = document.createElementNS(N, "path");
    p.setAttribute("d", `M50 0 C50 24 ${x} 16 ${x} 40`);
    p.setAttribute("vector-effect", "non-scaling-stroke");
    svg.append(p);
    cizgi[a.id] = p;
  });
  const uyeler = el(
    ".harita-uyeler",
    ekip.map((a) => kur(a)),
  );
  uyeler.style.gridTemplateColumns = `repeat(${ekip.length},minmax(0,1fr))`;
  const kok = el(
    ".harita" + (ekip.length > 3 ? ".kalabalik" : ""),
    { role: "img", "aria-label": `${lider.ad} şu agent'lara görev verebilir: ${ekip.map((a) => a.ad).join(", ")}` },
    kur(lider, true),
    svg,
    uyeler,
  );
  const yaz = (id, s, metin) => {
    const d = dugum[id];
    if (!d) return;
    d.dataset.durum = s;
    d.lastChild.textContent = metin;
  };
  return {
    kok,
    sifirla() {
      for (const id in dugum) yaz(id, "", "bekliyor");
      for (const id in cizgi) cizgi[id].dataset.yon = "";
    },
    hareket(o) {
      if (o.tur === "basla") {
        calisan[o.agent] = (calisan[o.agent] || 0) + 1;
        yaz(o.agent, "calisiyor", "düşünüyor");
      }
      if (o.tur === "bitti" && --calisan[o.agent] <= 0) yaz(o.agent, "bitti", "bitirdi");
      if (o.tur === "arac") yaz(o.kimden, "calisiyor", o.ad);
      if (o.tur === "devir") {
        yaz(o.kimden, "calisiyor", "görev verdi");
        if (cizgi[o.kime]) cizgi[o.kime].dataset.yon = "gider";
      }
      if (o.tur === "donus") {
        if (cizgi[o.kimden]) cizgi[o.kimden].dataset.yon = "gelir";
        yaz(o.kime, "calisiyor", "cevabı okuyor");
      }
    },
  };
}

/* ---- yazı kutusu: ana sayfa ve sohbetler aynı kutuyu kullanır ---- */
export function yazKutusu({ ipucu, sol, yolla, durdur }) {
  const girdi = el("textarea", { rows: 1, maxlength: 6000, placeholder: ipucu, "aria-label": ipucu });
  const gonder = el(
      "button.gonder",
      { type: "submit", "aria-label": "Gönder", title: "Gönder", disabled: true },
      ikon("yukariok2"),
    ),
    dur = el(
      "button.gonder",
      { type: "button", "aria-label": "Durdur", title: "Durdur", onclick: () => durdur?.() },
      ikon("dur"),
    );
  dur.hidden = true;
  const boy = () => {
    girdi.style.height = "auto";
    girdi.style.height = Math.min(girdi.scrollHeight, 200) + "px";
    gonder.disabled = !girdi.value.trim();
  };
  const ver = () => {
    const m = girdi.value.trim();
    if (m && !gonder.hidden) {
      if (yolla(m) !== false) {
        girdi.value = "";
        boy();
        if (telefon()) girdi.blur();
      }
    }
  };
  girdi.oninput = boy;
  girdi.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer:fine)").matches) {
      e.preventDefault();
      ver();
    }
  };
  const kok = el(
    "form.yaz-kutu",
    {
      onsubmit: (e) => {
        e.preventDefault();
        ver();
      },
      onclick: (e) => {
        if (e.target === e.currentTarget) girdi.focus();
      },
    },
    girdi,
    el(".yaz-alt", el(".yaz-sol", sol), gonder, dur),
  );
  return {
    kok,
    girdi,
    yaz(m) {
      girdi.value = m;
      boy();
      girdi.focus();
      girdi.setSelectionRange(m.length, m.length);
    },
    mesgul(m) {
      gonder.hidden = m;
      dur.hidden = !m;
    },
  };
}

/* ---- sohbet kutusu ---- */
/* calistir({ gorev, gecmis, iz, sor, iptal, sayac }) -> { metin, mesajlar } */
export function sohbetKutusu({
  tur,
  hedef,
  ad,
  oneriler = [],
  bos,
  ipucu,
  calistir,
  kayit,
  harita,
  isaretler,
  ust,
  bitince,
  topla = true,
}) {
  let kontrol = null,
    k = kayit ? { ...kayit } : null,
    gorunum;
  const iz = el("ol.iz"),
    oneri = el(".oneriler"),
    kutu = yazKutusu({ ipucu: ipucu || "Bir şey yaz", yolla: (m) => yolla(m), durdur: () => kontrol?.abort() });
  const alt = el("p.sohbet-ozet"),
    bosluk = el(".bos-sohbet", bos),
    govde = el(".kaydir.sohbet-govde", { tabindex: 0, "aria-live": "polite" }, el(".sutun", iz, alt));
  const ozetYaz = (x) =>
    `${(x.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn, ${x.token.toLocaleString("tr-TR")} token`;
  const bosMu = (b) => {
    kok.classList.toggle("yeni", b);
    bosluk.hidden = oneri.hidden = !b;
  };
  const sifirla = (y) => {
    kontrol?.abort();
    k = y ? { ...y } : null;
    iz.replaceChildren();
    gorunum = izKur(iz, k?.ogeler || [], { topla, hareket: harita && ((o) => harita.hareket(o)) });
    bosMu(!k);
    alt.textContent = k?.token ? ozetYaz(k) : "";
    harita?.sifirla();
  };

  function yolla(metin, baslik) {
    metin = metin.trim();
    if (!metin || kontrol) return false;
    calis(metin, baslik);
    return true;
  }
  async function calis(metin, baslik) {
    const benim = (kontrol = new AbortController()),
      sayac = { model: 0, arac: 0, token: 0 },
      t = Date.now();
    k ||= { id: yeniKimlik(), tur, hedef, ad, baslik: baslik || baslikBul(metin), sure: 0, token: 0, mesajlar: [] };
    k.ogeler = gorunum.ogeler;
    const bu = k;
    const baslat = () => {
      bosMu(false);
      alt.textContent = "";
      harita?.sifirla();
      kutu.mesgul(true);
      kok.classList.add("calisiyor");
      gorunum.ekle({ t: "kisi", metin });
      govde.scrollTop = govde.scrollHeight;
    };
    if (kok.classList.contains("yeni") && kok.isConnected) {
      kutu.kok.style.viewTransitionName = "yaz-kutu";
      await gecisle(baslat, () => (kutu.kok.style.viewTransitionName = ""));
    } else baslat();
    const gecmis = bu.mesajlar || [];
    let r;
    try {
      r = await calistir({
        gorev: metin,
        gecmis,
        iz: gorunum,
        sor: sorKur(iz, benim.signal),
        iptal: benim.signal,
        sayac,
      });
      bu.mesajlar = r.mesajlar;
      bu.durum = "bitti";
    } catch (e) {
      const durdu = e.name === "AbortError";
      if (!durdu && e.durum === undefined) console.error(e);
      gorunum.ekle({
        t: "uyari",
        metin: durdu ? "Durdurdun." : e.message || "Beklenmeyen bir hata oldu. Tekrar dene.",
      });
      bu.mesajlar = [
        ...gecmis,
        { role: "user", content: metin },
        { role: "assistant", content: "(Bu görev yarıda kaldı.)" },
      ];
      bu.durum = durdu ? "durdu" : "hata";
      harita?.sifirla();
    } finally {
      if (kontrol === benim) {
        kontrol = null;
        kutu.mesgul(false);
        kok.classList.remove("calisiyor");
      }
    }
    bu.sure += Date.now() - t;
    bu.token += sayac.token;
    if (k === bu) alt.textContent = ozetYaz(bu);
    kayitYaz({ ...bu, isaretler: r ? isaretler : [] });
    bitince?.(r, bu);
  }
  oneri.append(...oneriler.map((o) => dugme(o.ad, "oneri", () => yolla(o.metin, o.ad))));
  const kok = el("section.sohbet", ust, govde, el(".yaz", el(".sutun", bosluk, kutu.kok, oneri)));
  sifirla(k);
  return {
    kok,
    yolla,
    sifirla,
    yaz: kutu.yaz,
    durdur: () => kontrol?.abort(),
    get calisiyor() {
      return !!kontrol;
    },
  };
}

/* Alandaki bir agent'la konuşma kutusu. */
export function agentSohbeti(agentId, { kayit, harita = true } = {}) {
  const agent = agentBul(agentId);
  if (!agent) return null;
  const ekip = agent.baglilar.map(agentBul).filter(Boolean),
    h = harita && ekip.length ? haritaKur(agent, ekip) : null;
  const s = sohbetKutusu({
    tur: "sohbet",
    hedef: agentId,
    ad: agent.ad,
    oneriler: agent.gorevler,
    kayit,
    harita: h,
    ust: h?.kok,
    ipucu: `${agent.ad} için bir mesaj yaz`,
    isaretler: ekip.length ? ["agent_calistir", "ekip"] : ["agent_calistir"],
    bos: h ? [el("p", agent.aciklama)] : [avatar(agent, "dev"), el("p.bos-baslik", agent.ad), el("p", agent.aciklama)], // ekipte ad ve fotoğraf haritada zaten var
    calistir: (o) => {
      const a = agentBul(agentId);
      if (!a) throw Object.assign(new Error("Bu agent silinmiş."), { durum: 404 });
      return agentCalistir({ ...o, agent: a, agentlar: durum.ben.agentlar });
    },
  });
  return s;
}

/* ---- akış çalıştırma: adımları listeye yazar, sonucu kaydeder ---- */
export const ADIM_IKON = { kosul: "dallan", paralel: "paralel", onay: "el", metin: "yazi", agent: "robot" };
/* Agent adımı agent'ın simgesiyle, diğerleri türünün simgesiyle görünür. */
export const adimIkon = (a) => (a.tur === "agent" ? agentBul(a.agent)?.ikon || "robot" : ADIM_IKON[a.tur]);
export const adimAvatar = (a, sinif) => avatar({ ikon: adimIkon(a) }, sinif);
export async function akisKos({ akis, girdi, kap, iptal, dugum }) {
  const g = izKur(kap),
    ogeler = new Map(),
    sayac = { model: 0, arac: 0, token: 0 },
    t = Date.now(),
    hepsi = new Map();
  const gez = (l) =>
    l.forEach((a) => {
      hepsi.set(a.id, a);
      [a.evet, a.hayir, ...(a.kollar || [])].forEach((k) => k && gez(k));
    });
  gez(akis.adimlar);
  let r;
  try {
    r = await akisCalistir({
      akis,
      girdi,
      agentlar: durum.ben.agentlar,
      iptal: iptal.signal,
      sayac,
      sor: sorKur(kap, iptal.signal),
      adimDurumu(id, d) {
        let o = ogeler.get(id);
        const a = hepsi.get(id);
        if (!o) {
          o = { t: "adim", ad: a.ad, ikon: adimIkon(a), alt: [] };
          Object.assign(o, d);
          ogeler.set(id, o);
          g.ekle(o);
        } else {
          Object.assign(o, d);
          g.degisti(o);
        }
        dugum?.(id, d, o);
      },
      izAl: (id) => ({
        ekle: (o, ust) => g.ekle(o, ust || ogeler.get(id)),
        degisti: g.degisti,
        bekliyor: (m, ust) => g.bekliyor(m, ust || ogeler.get(id)),
      }),
    });
    if (r.durum === "red") g.ekle({ t: "uyari", metin: r.metin });
    else g.ekle({ t: "sonuc", metin: r.metin });
  } catch (e) {
    const durdu = e.name === "AbortError";
    if (!durdu && e.durum === undefined) console.error(e);
    iptal.abort(); // paralel kollar da dursun
    g.ekle({ t: "uyari", metin: durdu ? "Durdurdun." : e.message });
    r = { durum: durdu ? "durdu" : "hata", metin: "" };
  }
  kayitYaz({
    id: yeniKimlik(),
    tur: "akis",
    hedef: akis.id,
    ad: akis.ad,
    baslik: baslikBul(girdi),
    sure: Date.now() - t,
    token: sayac.token,
    durum: r.durum,
    ogeler: [{ t: "kisi", metin: girdi }, ...g.ogeler],
    isaretler: r.durum === "bitti" || r.durum === "red" ? ["akis"] : [],
  });
  return { ...r, sayac, sure: Date.now() - t };
}
