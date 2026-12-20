/* Kişisel sayfalar ve paneller. Panellerin tamamı veriyle tanımlanır; asistan da buradaki türleri kullanır. */
import {
  agentBul,
  akisBul,
  alan,
  avatar,
  bildir,
  doldur,
  dugme,
  durum,
  el,
  eminMisin,
  fazlaMenu,
  ikon,
  kayitYaz,
  komut,
  tercih,
  yeniKimlik,
  zaman,
} from "./ortak.js";
import { agentCalistir, hedefSec } from "./motor.js";
import { agentSohbeti, akisKos, izKur, sonucKarti, sorKur, yazKutusu } from "./sohbet.js";

const bosPanel = (metin) => el("p.soluk", metin);
const satir = (href, i, baslik, alt, son) =>
  el(
    "a.satir",
    { href },
    avatar(typeof i === "string" ? { ikon: i } : i),
    el("span.satir-yazi", el("b", baslik), alt && el("small", alt)),
    son && el("span.satir-son", son),
  );

export const ADIMLAR = [
  ["agent_calistir", "Hazır bir agent'ı çalıştır", 'Sipariş asistanı, "Tarihi eksik talep" görevi', "#/agent/lojistik"],
  ["ekip", "Bir agent ekibini izle", "Kredi ekip lideri işi üç agent'a dağıtır", "#/agent/kredi"],
  ["akis", "Bir akış çalıştır", "Gelen maili ayırır, cevabı sana onaylatır", "#/akis/f_mail"],
  [
    "arayuz",
    "Görünümü asistana değiştirt",
    "Renk, sayfa ya da panel iste",
    "Koyu bir görünüme geç ve vurgu rengini turkuaz yap.",
  ],
  [
    "agent",
    "Asistana bir agent kurdur",
    "Aklındaki işi birkaç cümleyle anlat",
    "Bana ders programımı ve sınav tarihlerimi bilen bir çalışma asistanı kur. Örnek verileri sen uydur. Onunla konuşabileceğim bir sayfa da ekle.",
  ],
  ["vitrin", "Vitrinde paylaş", "Agent'ını ya da akışını sınıfa aç", "#/vitrin"],
];
const adimListesi = () =>
  el(
    "ol.yapilacak",
    ADIMLAR.map(([id, b, a, h]) => {
      const t = durum.ben.ilerleme[id],
        y = [el("span.kutucuk", t && ikon("tik")), el("span.satir-yazi", el("b", b), el("small", a)), ikon("sag")];
      return el(
        "li" + (t ? ".bitti" : ""),
        h.startsWith("#")
          ? el("a", { href: h }, y)
          : el("button", { type: "button", onclick: () => asistanaYaz(h) }, y),
      );
    }),
  );

const ICERIK = {
  not: (p) => el("p.panel-metin", p.metin),
  sayi: (p) => [el("p.panel-sayi", p.deger), p.aciklama && el("p.soluk", p.aciklama)],
  liste: (p) =>
    el(
      "ul.panel-liste",
      p.maddeler.map((m) =>
        el(
          "li",
          el(
            "label",
            el("input", {
              type: "checkbox",
              checked: isaretli(p.id, m),
              onchange: (e) => isaretle(p.id, m, e.target.checked),
            }),
            el("span", m),
          ),
        ),
      ),
    ),
  tablo: (p) =>
    el(
      ".tablo-kap",
      el(
        "table",
        el(
          "thead",
          el(
            "tr",
            p.sutunlar.map((s) => el("th", { scope: "col" }, s)),
          ),
        ),
        el(
          "tbody",
          p.satirlar.map((s) =>
            el(
              "tr",
              s.map((h) => el("td", h)),
            ),
          ),
        ),
      ),
    ),
  grafik(p) {
    const en = Math.max(...p.veriler.map((v) => Math.abs(v.deger)), 1);
    return el(
      "dl.grafik",
      p.veriler.map((v) => {
        const c = el("i");
        c.style.width = (Math.abs(v.deger) / en) * 100 + "%";
        return el(
          "div",
          el("dt", v.ad),
          el("dd", el("span.cubuk", c), el("b", v.deger.toLocaleString("tr-TR") + (p.birim ? " " + p.birim : ""))),
        );
      }),
    );
  },
  baglanti: (p) =>
    el(
      "ul.panel-baglanti",
      p.baglantilar.map((b) =>
        el(
          "li",
          el(
            "a",
            { href: /^https:\/\//.test(b.url) ? b.url : null, target: "_blank", rel: "noopener noreferrer" },
            b.ad,
          ),
        ),
      ),
    ),
  agentlar: () => durum.ben.agentlar.slice(0, 5).map((a) => satir("#/agent/" + a.id, a, a.ad, a.aciklama)),
  akislar: () =>
    durum.ben.akislar.length
      ? durum.ben.akislar.slice(0, 5).map((a) => satir("#/akis/" + a.id, a, a.ad, a.aciklama))
      : bosPanel("Henüz akışın yok."),
  calismalar: () =>
    durum.ben.kayitlar.length
      ? durum.ben.kayitlar
          .slice(0, 5)
          .map((k) =>
            satir(
              "#/gecmis/" + k.id,
              k.tur === "akis"
                ? akisBul(k.hedef) || "akis"
                : k.tur === "asistan"
                  ? "sihir"
                  : agentBul(k.hedef) || "robot",
              k.baslik || k.ad,
              k.ad,
              zaman(k.zaman),
            ),
          )
      : bosPanel("Bir agent ya da akış çalıştırınca burada görünür."),
  gorevler: adimListesi,
  sohbet(p) {
    const s = agentSohbeti(p.agent);
    return s ? s.kok : bosPanel("Bu panelin agent'ı silinmiş. Asistandan başka bir agent bağlamasını isteyebilirsin.");
  },
  form,
};
let asistanaYaz = () => {};
export const asistanBagla = (f) => (asistanaYaz = f);
const DEPO = () => "isaret:" + durum.ben.ad;
const isaretler = () => {
  try {
    return JSON.parse(localStorage.getItem(DEPO())) || {};
  } catch {
    return {};
  }
};
const isaretli = (p, m) => !!isaretler()[p]?.includes(m);
const isaretle = (p, m, v) => {
  const d = isaretler();
  d[p] = (d[p] || []).filter((x) => x !== m);
  if (v) d[p].push(m);
  try {
    localStorage.setItem(DEPO(), JSON.stringify(d));
  } catch {
    /* gizli pencere */
  }
};

/* Form paneli: alanları doldur, agent'ı ya da akışı çalıştır. */
function form(p) {
  const hedef = p.hedef_tur === "akis" ? akisBul(p.hedef) : agentBul(p.hedef);
  if (!hedef) return bosPanel("Bu formun çalıştıracağı agent ya da akış silinmiş.");
  const g = Object.fromEntries(
    p.alanlar.map((a) => [
      a.ad,
      a.tur === "uzun"
        ? el("textarea", { rows: 3, maxlength: 3000, required: true })
        : a.tur === "secim"
          ? el(
              "select",
              a.secenekler.map((s) => el("option", { value: s }, s)),
            )
          : el("input", {
              type: { sayi: "number", tarih: "date" }[a.tur] || "text",
              step: "any",
              maxlength: 300,
              required: true,
            }),
    ]),
  );
  const iz = el("ol.iz"),
    cikti = el(".form-cikti", { hidden: true }),
    not = el("p.soluk", `Formu ${hedef.ad} işler.`);
  let kontrol = null;
  const calis = el("button.ana", { type: "submit" }, ikon("oynat"), el("span", p.dugme || "Çalıştır")),
    dur = dugme("Durdur", "ikincil", () => kontrol?.abort(), "dur");
  dur.hidden = true;
  async function gonder(e) {
    e.preventDefault();
    if (kontrol) return;
    kontrol = new AbortController();
    calis.hidden = true;
    dur.hidden = false;
    iz.replaceChildren();
    cikti.hidden = true;
    const gorev = doldur(
        p.sablon,
        Object.fromEntries(
          Object.entries(g).map(([k, x]) => [
            k.toLocaleLowerCase("tr"),
            x.type === "date" && x.value ? x.value.split("-").reverse().join(".") : x.value,
          ]),
        ),
      ),
      t = Date.now();
    let metin;
    if (p.hedef_tur === "akis") {
      const r = await akisKos({ akis: hedef, girdi: gorev, kap: iz, iptal: kontrol });
      metin = r.durum === "bitti" && r.metin;
    } else {
      const gor = izKur(iz, [], { topla: true }),
        sayac = { model: 0, arac: 0, token: 0 };
      let s = "bitti";
      try {
        metin = (
          await agentCalistir({
            agent: agentBul(p.hedef) || hedef,
            gorev,
            agentlar: durum.ben.agentlar,
            iz: gor,
            sor: sorKur(iz, kontrol.signal),
            iptal: kontrol.signal,
            sayac,
          })
        ).metin;
      } catch (h) {
        s = h.name === "AbortError" ? "durdu" : "hata";
        gor.ekle({ t: "uyari", metin: s === "durdu" ? "Durdurdun." : h.message });
      }
      kayitYaz({
        id: yeniKimlik(),
        tur: "sohbet",
        hedef: p.hedef,
        ad: hedef.ad,
        baslik: p.baslik || gorev.slice(0, 100),
        sure: Date.now() - t,
        token: sayac.token,
        durum: s,
        ogeler: [{ t: "kisi", metin: gorev }, ...gor.ogeler],
        isaretler: s === "bitti" ? ["agent_calistir"] : [],
      });
    }
    if (metin) {
      cikti.replaceChildren(sonucKarti(metin));
      cikti.hidden = false;
      iz.lastElementChild?.matches(".cevap,.sonuc") && iz.lastElementChild.remove();
    }
    kontrol = null;
    calis.hidden = false;
    dur.hidden = true;
  }
  return el(
    "form.panel-form",
    { onsubmit: gonder },
    p.metin && el("p", p.metin),
    p.alanlar.map((a) => alan(a.etiket, g[a.ad])),
    el(".dugmeler", calis, dur, not),
    iz,
    cikti,
  );
}

/* Durum taşıyan paneller (sohbet, form) değişmedikçe yeniden kurulmaz. */
const onbellek = new Map();
export const onbellekSil = () => onbellek.clear();
function panel(p, s, i) {
  const canli = p.tur === "sohbet" || p.tur === "form",
    imza = JSON.stringify([
      p,
      i,
      s.paneller.length,
      canli && !!(p.tur === "form" && p.hedef_tur === "akis" ? akisBul(p.hedef) : agentBul(p.agent || p.hedef)),
    ]);
  const e = onbellek.get(p.id);
  if (canli && e?.imza === imza) return e.kok;
  const tasi = (y) => {
    const sira = s.paneller.map((x) => x.id);
    sira.splice(i, 1);
    sira.splice(i + y, 0, p.id);
    komut("sayfa_guncelle", { sayfa: s.id, sira });
  };
  const menu = el(
    "details.menu",
    el("summary", { "aria-label": "Panel seçenekleri", title: "Panel seçenekleri" }, ikon("fazla")),
    el(
      ".menu-liste",
      { onclick: () => menu.removeAttribute("open") },
      i > 0 && dugme("Öne al", "", () => tasi(-1), "yukari"),
      i < s.paneller.length - 1 && dugme("Arkaya al", "", () => tasi(1), "asagiok"),
      [
        ["ucte", "Dar"],
        ["yarim", "Yarım"],
        ["tam", "Tam genişlik"],
      ]
        .filter(([g]) => g !== p.genislik)
        .map(([g, y]) =>
          dugme(y, "", () => komut("panel_guncelle", { panel_id: p.id, degisiklik: { genislik: g } }), "ayar"),
        ),
      dugme(
        "Asistana değiştirt",
        "",
        () => asistanaYaz(`"${p.baslik || p.tur}" panelinde (${p.id}) şunu değiştir: `, true),
        "sihir",
      ),
      dugme(
        "Sil",
        "",
        async () => {
          if (
            await eminMisin(
              "Panel silinsin mi?",
              `"${p.baslik || p.tur}" paneli sayfadan kalkar. Asistandaki geri al düğmesiyle geri gelir.`,
            )
          )
            komut("panel_sil", { panel_id: p.id });
        },
        "cop",
      ),
    ),
  );
  const kok = el(
    `article.panel.${p.genislik}.p-${p.tur}`,
    { "data-panel": p.id },
    el("header", el("h2", p.baslik), menu),
    el(".panel-govde", ICERIK[p.tur](p)),
  );
  if (canli) onbellek.set(p.id, { imza, kok });
  return kok;
}
/* Asistana sık sorulanlar; hem ana sayfada hem asistan panelinde görünür. */
export const ASISTAN_ONERI = [
  {
    ad: "Görünümü değiştir",
    metin: "Arayüzüme gece mavisi bir görünüm ver, vurgu rengini turkuaz yap ve köşeleri yuvarlat.",
  },
  {
    ad: "Sayfa yap",
    metin:
      "Bana bir sipariş sayfası yap: nereden, nereye, palet ve tarih alanları olan bir form olsun, formu gönderince Sipariş asistanı çalışsın. Yanına bu ayın siparişlerini gösteren örnek bir grafik ekle.",
  },
  {
    ad: "Agent kur",
    metin:
      "Kafedeki menüyü ve stokları bilen bir barista agent'ı kur. Sipariş almadan önce bana sorsun. Onunla konuşabileceğim bir sayfa da ekle.",
  },
  {
    ad: "Ekip kur",
    metin:
      "Etkinlik planlayan bir agent ekibi kur: biri salonu, biri bütçeyi, biri duyuruyu hazırlasın, bir lider işi dağıtsın.",
  },
];
/* Ana sayfa: karşılama, tek yazı kutusu ve kime yazıldığı. Panelleri kişi ya da asistan ekler.
   Otomatik: mesaj kısa bir model çağrısıyla en uygun agent'a ya da asistana gider. */
const OTOMATIK_ONERI = [
  { ad: "Tema değiştir", metin: "Arayüzüme gece mavisi bir görünüm ver, vurgu rengini turkuaz yap.", hedef: "asistan" },
  {
    ad: "Kredi başvurusu",
    metin: "Delta Makine A.Ş. 50 milyon TL işletme kredisi istiyor. Ekibinle birlikte ön incelemeyi hazırla.",
    hedef: "kredi",
  },
  {
    ad: "Sipariş maili",
    metin:
      "Kimden: depo@egetekstil.example\nKonu: Taşıma talebi\n\nMerhaba, Bursa'dan Ankara'ya 10 palet yükümüz var. Fiyat alabilir miyiz?",
    hedef: "lojistik",
  },
  {
    ad: "Agent kur",
    metin: "Kafedeki menüyü ve stokları bilen bir barista agent'ı kur. Onunla konuşabileceğim bir sayfa da ekle.",
    hedef: "asistan",
  },
];
function anaSayfa(s, agentaYaz) {
  const kayitli = tercih.al("kime");
  let kime = kayitli === "asistan" || agentBul(kayitli) ? kayitli : "otomatik",
    yonlendiriyor = false;
  const oneri = el(".oneriler");
  const sec = el(
    "select",
    {
      "aria-label": "Kime yazıyorsun?",
      onchange: (e) => {
        kime = e.target.value;
        tercih.yaz("kime", kime);
        ciz(true);
      },
    },
    el("option", { value: "otomatik", selected: kime === "otomatik" }, "Otomatik seç"),
    el("option", { value: "asistan", selected: kime === "asistan" }, "Arayüz asistanı"),
    el(
      "optgroup",
      { label: "Agent'ların" },
      durum.ben.agentlar.map((a) => el("option", { value: a.id, selected: a.id === kime }, a.ad)),
    ),
  );
  const gonder = (hedef, m, baslik) => (hedef === "asistan" ? asistanaYaz(m) : agentaYaz(hedef, m, baslik));
  async function otomatik(m, baslik) {
    yonlendiriyor = true;
    kutu.mesgul(true);
    kutu.kok.classList.add("yonlendiriyor");
    const adaylar = [
      {
        id: "asistan",
        ad: "Arayüz asistanı",
        aciklama: "Ekranı, temayı, menüyü, sayfaları ve panelleri değiştirir; yeni agent ve akış kurar.",
      },
      ...durum.ben.agentlar.map(({ id, ad, aciklama }) => ({ id, ad, aciklama })),
    ];
    let h = null;
    try {
      h = await hedefSec(m, adaylar);
    } catch (e) {
      bildir(e.message + " Mesaj asistana gitti.");
    }
    yonlendiriyor = false;
    kutu.mesgul(false);
    kutu.kok.classList.remove("yonlendiriyor");
    h ||= adaylar[0];
    bildir(`${h.ad} seçildi.`);
    gonder(h.id, m, baslik);
  }
  const yolla = (m, baslik, hedef) => {
    if (yonlendiriyor) return false;
    if (hedef || kime !== "otomatik") gonder(hedef || kime, m, baslik);
    else otomatik(m, baslik);
    return true;
  };
  const kutu = yazKutusu({
    ipucu: "Ne yapmak istersin?",
    sol: el("label.kime", el("span", "Kime:"), sec),
    yolla: (m) => yolla(m),
    durdur: () => {},
  });
  function ciz(gecis) {
    if (gecis) {
      oneri.classList.remove("gir");
      void oneri.offsetWidth;
      oneri.classList.add("gir");
    }
    oneri.replaceChildren(
      ...(kime === "otomatik"
        ? OTOMATIK_ONERI.filter((o) => o.hedef === "asistan" || agentBul(o.hedef))
        : kime === "asistan"
          ? ASISTAN_ONERI
          : agentBul(kime).gorevler
      ).map((o) => dugme(o.ad, "oneri", () => yolla(o.metin, o.ad, o.hedef))),
    );
  }
  ciz();
  const biten = ADIMLAR.filter(([i]) => durum.ben.ilerleme[i]).length,
    siradaki = ADIMLAR.find(([i]) => !durum.ben.ilerleme[i]);
  const cubuk = el("i");
  cubuk.style.width = (biten / ADIMLAR.length) * 100 + "%";
  const adimlar =
    siradaki &&
    el(
      "details.baslangic",
      { open: tercih.al("baslangic") === "1", ontoggle: (e) => tercih.yaz("baslangic", e.target.open ? "1" : "0") },
      el(
        "summary",
        el("span.satir-yazi", el("b", "Workshop adımları"), el("small", `Sıradaki: ${siradaki[1]}`)),
        el("span.ince-cubuk", cubuk),
        el("span.sayac", `${biten} / ${ADIMLAR.length}`),
        ikon("asagi"),
      ),
      adimListesi(),
    );
  return el(
    ".ana" + (s.paneller.length ? ".dolu" : ""),
    el(".karsilama", el("h1", durum.ben.arayuz.baslik), s.aciklama && el("p", s.aciklama), kutu.kok, oneri, adimlar),
    s.paneller.length > 0 &&
      el(
        ".paneller",
        s.paneller.map((p, i) => panel(p, s, i)),
      ),
  );
}
export function sayfaCiz(id, agentaYaz) {
  const s = durum.ben.arayuz.sayfalar.find((x) => x.id === id) || durum.ben.arayuz.sayfalar[0];
  if (s.id === "ana") return anaSayfa(s, agentaYaz);
  const kok = el(
    ".sayfa",
    el("header.sayfa-ust", el("div", el("h1", s.ad), s.aciklama && el("p", s.aciklama))),
    s.paneller.length
      ? el(
          ".paneller",
          s.paneller.map((p, i) => panel(p, s, i)),
        )
      : el(".bos", ikon("sihir"), el("p", "Bu sayfa henüz boş. Asistana burada ne görmek istediğini yaz.")),
  );
  kok.eylem = [
    dugme("Panel ekle", "ikincil", () => asistanaYaz(`"${s.ad}" sayfasına şu paneli ekle: `, true), "arti"),
    fazlaMenu([
      [
        "Sayfayı sil",
        "cop",
        async () => {
          if (await eminMisin("Sayfa silinsin mi?", `"${s.ad}" sayfası panelleriyle birlikte silinir.`))
            komut("sayfa_sil", { sayfa: s.id });
        },
        true,
      ],
    ]),
  ];
  return kok;
}
