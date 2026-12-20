/* Agent listesi ve agent düzenleme ekranı. */
import {
  agentBul,
  alan,
  aracAvatar,
  avatar,
  bildir,
  dugme,
  durum,
  el,
  eminMisin,
  fazlaMenu,
  ikon,
  ikonDugme,
  iste,
  benYaz,
  komut,
  pencere,
  yan,
} from "./ortak.js";
import { aracKur, sistemMetni } from "./motor.js";
import { agentSohbeti } from "./sohbet.js";
import { kodPaneli, kodPenceresiAc } from "./kod.js";

export const paylas = async (tur, id) => {
  try {
    benYaz((await iste("api/vitrin", { method: "POST", govde: { tur, id } })).ben);
    bildir("Vitrinde paylaşıldı.", ["Vitrini aç", () => (location.hash = "#/vitrin")]);
  } catch (e) {
    bildir(e.message);
  }
};
const aracSayisi = (a) => a.araclar.length + a.ozel_araclar.length;

export function agentListesi(asistanaYaz) {
  const gruplar = Map.groupBy(durum.ben.agentlar, (a) => a.grup || "Diğer");
  const yeni = async () => {
    const ad = `Yeni agent ${durum.ben.agentlar.length + 1}`,
      r = await komut("agent_olustur", {
        ad,
        aciklama: "Ne iş yaptığını tek cümleyle yaz.",
        rol: "Sen bir asistansın.",
        talimat: "Cevabı kısa yaz.\nBilmediğin bir şeyi uydurma.",
      });
    if (r) location.hash = "#/" + r.hedef.replace(":", "/");
  };
  return el(
    ".sayfa",
    el(
      "header.sayfa-ust",
      el("div", el("h1", "Agent'lar"), el("p", "Hazır bir agent'ı dene ya da kendi agent'ını kur.")),
      el(
        ".dugmeler",
        dugme("Asistana kurdur", "ana", () => asistanaYaz("Bana şu işi yapan bir agent kur: ", true), "sihir"),
        dugme("Boş agent", "ikincil", yeni, "arti"),
      ),
    ),
    [...gruplar].map(([g, l]) =>
      el(
        "section.grup",
        el("h2", g),
        el(
          ".agent-izgara",
          l.map((a) =>
            el(
              "a.agent-kart",
              { href: "#/agent/" + a.id, "data-agent": a.id },
              avatar(a, "buyuk"),
              el(
                "span",
                el("b", a.ad),
                el("p", a.aciklama),
                el(
                  "small",
                  [
                    aracSayisi(a) ? `${aracSayisi(a)} araç` : "araçsız",
                    a.baglilar.length && `ekibinde ${a.baglilar.length} agent`,
                  ]
                    .filter(Boolean)
                    .join(", "),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

const sohbetler = new Map();
let acikSekme = "talimat";
export const sohbetleriSil = () => {
  sohbetler.forEach((x) => x.s.durdur());
  sohbetler.clear();
};
export function agentSayfasi(id, kayit) {
  const a = agentBul(id);
  if (!a)
    return el(
      ".bos",
      ikon("robot"),
      el("p", "Bu agent artık yok."),
      el("a", { href: "#/agentlar" }, "Agent listesine dön"),
    );
  const yaz = (d) => komut("agent_guncelle", { agent: id, ...d }, true),
    yenidenCiz = (d) => komut("agent_guncelle", { agent: id, ...d });
  const imza = JSON.stringify([a.ad, a.ikon, a.gorevler, a.baglilar.map((b) => agentBul(b)?.ad)]);
  let o = sohbetler.get(id);
  if (!o || (o.imza !== imza && !o.s.calisiyor) || kayit) {
    o = { imza, s: agentSohbeti(id, { kayit }) };
    sohbetler.set(id, o);
  }

  const metinAlani = (etiket, ad, satirlar, not) =>
    alan(
      etiket,
      el("textarea", {
        rows: satirlar,
        maxlength: { rol: 1500, talimat: 4000, bilgi: 4000, aciklama: 240 }[ad],
        value: a[ad],
        onchange: (e) => yaz({ [ad]: e.target.value }),
      }),
      not,
    );
  /* Simge seçici: Copilot Studio'daki gibi renkli karolardan biri seçilir. */
  async function simgeSec() {
    let secilen = null;
    await pencere(
      "Simge seç",
      el(
        ".simge-izgara",
        durum.sozluk.ikonlar.map((i) =>
          el(
            "button",
            {
              type: "button",
              "aria-label": i,
              title: i,
              "aria-pressed": String(i === a.ikon),
              onclick: (e) => {
                secilen = i;
                e.currentTarget.closest("dialog").querySelector("header button").click();
              },
            },
            avatar({ ikon: i }),
          ),
        ),
      ),
    );
    if (secilen && secilen !== a.ikon) yenidenCiz({ ikon: secilen });
  }
  const anahtar = (yazi, acik, degis) =>
    el(
      "label.anahtar",
      el("input", { type: "checkbox", checked: acik, onchange: (e) => degis(e.target.checked) }),
      el("span", yazi),
    );
  const SEKME = {
    talimat: [
      "Talimat",
      () => [
        el(
          ".ikili",
          alan("Adı", el("input", { maxlength: 60, value: a.ad, onchange: (e) => yenidenCiz({ ad: e.target.value }) })),
          alan(
            "Simge",
            el("button.simge-sec", { type: "button", onclick: simgeSec }, avatar(a), el("span", "Değiştir")),
          ),
        ),
        metinAlani("Kart tanımı", "aciklama", 2, "Diğer agent'lar ona iş verirken bunu okur."),
        metinAlani("Rolü", "rol", 3),
        metinAlani("Talimatı", "talimat", 8, "Her satırda bir kural."),
        metinAlani("Bilgi notu", "bilgi", 5, "Her satır ayrı bir bilgi. Gerçek kişisel veri yazma."),
      ],
    ],
    araclar: [
      "Araçlar",
      () => {
        const secili = new Map(a.araclar.map((t) => [t.ad, t])),
          gruplar = Map.groupBy(durum.sozluk.kutuphane, (t) => t.grup);
        const kaydet = () => yaz({ araclar: [...secili.values()] });
        const satir = (t) => {
          const s = secili.get(t.ad),
            k = el(
              ".arac-satir" + (s ? ".acik" : ""),
              aracAvatar(t.ad),
              el("div", el("b", t.ad), el("p", t.aciklama)),
              el(
                ".anahtarlar",
                anahtar("Kullan", !!s, (v) => {
                  v ? secili.set(t.ad, { ad: t.ad, onay: t.onay }) : secili.delete(t.ad);
                  kaydet();
                  k.replaceWith(satir(t));
                }),
                s &&
                  anahtar("Önce bana sor", s.onay, (v) => {
                    secili.set(t.ad, { ad: t.ad, onay: v });
                    kaydet();
                  }),
              ),
            );
          return k;
        };
        const ozel = (t, i) =>
          el(
            ".arac-satir.acik",
            aracAvatar(t.ad),
            el(
              "div",
              el("b", t.ad),
              el("p", t.aciklama),
              el("small", "Örnek veri döndürür" + (t.onay ? ", önce sana sorar" : "")),
            ),
            el(
              ".dugmeler",
              ikonDugme("Düzenle", "ayar", () => ozelArac(i)),
              ikonDugme("Sil", "cop", () => yenidenCiz({ ozel_araclar: a.ozel_araclar.filter((_, n) => n !== i) })),
            ),
          );
        async function ozelArac(i) {
          const t = a.ozel_araclar[i] || { ad: "", aciklama: "", parametreler: [], cevap: "", onay: false };
          const g = {
            ad: el("input", { value: t.ad, maxlength: 40, placeholder: "stok_bak" }),
            aciklama: el("textarea", { rows: 2, maxlength: 300, value: t.aciklama }),
            par: el("textarea", {
              rows: 2,
              value: t.parametreler.map((p) => `${p.ad}: ${p.aciklama}`).join("\n"),
              placeholder: "urun: Aranacak ürünün adı",
            }),
            cevap: el("textarea", {
              rows: 6,
              maxlength: 2000,
              value: t.cevap,
              placeholder: "Defter: 14 adet, 45 TL\nKalem: 60 adet, 12 TL",
            }),
            onay: el("input", { type: "checkbox", checked: t.onay }),
          };
          await pencere(
            a.ozel_araclar[i] ? "Aracı düzenle" : "Yeni araç",
            el(
              ".form",
              alan("Adı", g.ad, "Küçük harf ve alt çizgi."),
              alan("Ne zaman kullanılır?", g.aciklama, "Model aracı buna bakarak seçer."),
              alan("Parametreler", g.par, "Her satıra bir tane, ad: açıklama"),
              alan(
                "Döndüreceği örnek veri",
                g.cevap,
                "Gerçek sisteme bağlanmaz. Parametreyi {{urun}} diye ekleyebilirsin.",
              ),
              el("label.anahtar", g.onay, el("span", "Çalışmadan önce bana sor")),
            ),
            [
              [
                "Kaydet",
                "ana",
                async () => {
                  const y = {
                    ad: g.ad.value.trim(),
                    aciklama: g.aciklama.value.trim(),
                    cevap: g.cevap.value,
                    onay: g.onay.checked,
                    parametreler: g.par.value
                      .split("\n")
                      .filter((x) => x.trim())
                      .map((x) => {
                        const [p, ...d] = x.split(":");
                        return { ad: p.trim(), aciklama: d.join(":").trim() || p.trim() };
                      }),
                  };
                  const l = [...a.ozel_araclar];
                  l[i < l.length ? i : l.length] = y;
                  return (await yenidenCiz({ ozel_araclar: l })) || undefined;
                },
              ],
            ],
          );
        }
        return [
          el(
            ".bolum-ust",
            el("h3", "Bu agent'a özel"),
            dugme("Araç yaz", "ikincil", () => ozelArac(a.ozel_araclar.length), "arti"),
          ),
          a.ozel_araclar.length
            ? a.ozel_araclar.map(ozel)
            : el("p.soluk", "Kütüphanede olmayan bir araç gerekiyorsa burada tanımla."),
          [...gruplar]
            .sort(([, x], [, y]) => y.filter((t) => secili.has(t.ad)).length - x.filter((t) => secili.has(t.ad)).length)
            .map(([g, l]) =>
              el(
                "details.arac-grup",
                { open: l.some((t) => secili.has(t.ad)) },
                el("summary", g, el("small", `${l.filter((t) => secili.has(t.ad)).length} / ${l.length}`)),
                l.map(satir),
              ),
            ),
        ];
      },
    ],
    ekip: [
      "Ekip",
      () => [
        el(
          "p.soluk",
          "Seçtiğin agent'lara görev verebilir. Her biri kendi talimatı ve araçlarıyla çalışır, yalnızca verilen görevi görür.",
        ),
        durum.ben.agentlar
          .filter((x) => x.id !== id)
          .map((x) =>
            el(
              ".arac-satir" + (a.baglilar.includes(x.id) ? ".acik" : ""),
              avatar(x),
              el("div", el("b", x.ad), el("p", x.aciklama)),
              el(
                ".anahtarlar",
                anahtar("Ekipte", a.baglilar.includes(x.id), (v) =>
                  yenidenCiz({ baglilar: v ? [...a.baglilar, x.id] : a.baglilar.filter((b) => b !== x.id) }),
                ),
              ),
            ),
          ),
      ],
    ],
    model: [
      "Modelin gördüğü",
      () => {
        const g = agentBul(id),
          ekip = g.baglilar.map(agentBul).filter(Boolean),
          { tools } = aracKur(g, ekip);
        return [
          el("p.soluk", "Model her turda bunları ve konuşmayı alır. Araçların kodunu görmez."),
          el("h3", "Talimat"),
          el("pre", sistemMetni(g, ekip)),
          el("h3", `Araç tanımları (${tools.length})`),
          el(
            "pre",
            JSON.stringify(
              tools.map((t) => t.function),
              null,
              2,
            ),
          ),
          el("h3", "Agent kartı"),
          el("p.soluk", "Ekip arkadaşları bu agent'ı yalnızca bu kadar tanır."),
          el("pre", JSON.stringify({ name: g.ad, description: g.aciklama }, null, 2)),
        ];
      },
    ],
  };
  // Ayarlar sağ panelde, asistanla aynı yerde açılır; ekran ikiye üçe bölünmez.
  const govde = el(".sekme-govde.kaydir"),
    basliklar = el(".alt-sekmeler", { role: "tablist", "aria-label": "Ayar bölümleri" });
  const sec = (s, gecis) => {
    acikSekme = s;
    basliklar.replaceChildren(
      ...Object.entries(SEKME).map(([k, [y]]) =>
        el(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": String(k === s),
            onclick: () => k !== acikSekme && sec(k, true),
          },
          y,
        ),
      ),
    );
    govde.replaceChildren(...[SEKME[s][1]()].flat(Infinity).filter(Boolean));
    govde.scrollTop = 0;
    if (gecis) {
      govde.classList.remove("gir");
      void govde.offsetWidth;
      govde.classList.add("gir");
    }
  };
  sec(SEKME[acikSekme] ? acikSekme : "talimat");
  const kok = el(".agent-sayfa", o.s.kok);
  kok.yan = [
    {
      id: "ayarlar",
      ad: "Ayarlar",
      govde: el("section.ayar-panel", { "aria-label": "Agent ayarları" }, basliklar, govde),
    },
    {
      id: "kod",
      ad: "Kod",
      govde: kodPaneli("agent", id).kok,
      eylem: [ikonDugme("Kodu ayrı pencerede aç", "ayri", () => kodPenceresiAc("agent", id), "simge.yalniz-pc")],
    },
  ];
  const kodu = dugme("Kod", "ikincil", () => yan.degistir("kod"), "kod");
  kodu.dataset.sekme = "kod";
  const duzenle = dugme("Düzenle", "ikincil", () => yan.degistir("ayarlar"), "ayar");
  duzenle.dataset.sekme = "ayarlar";
  kok.sol = [avatar(a), el("div", el("h1", a.ad), el("p", a.aciklama))];
  kok.eylem = [
    ikonDugme("Yeni sohbet", "kalem", () => o.s.sifirla()),
    kodu,
    duzenle,
    fazlaMenu([
      ["Vitrinde paylaş", "paylas", () => paylas("agent", id)],
      [
        "Agent'ı sil",
        "cop",
        async () => {
          if (await eminMisin("Agent silinsin mi?", `"${a.ad}" silinir. Onu kullanan akış adımları çalışmaz.`)) {
            if (await komut("agent_sil", { agent: id }, true)) location.hash = "#/agentlar";
          }
        },
        true,
      ],
    ]),
  ];
  return kok;
}
/* Ana sayfadan gelen mesajı agent'ın sohbetinde başlatır. */
export function agentaYolla(id, metin, baslik) {
  const o = sohbetler.get(id);
  if (!o || o.s.calisiyor) return false;
  o.s.sifirla();
  return o.s.yolla(metin, baslik);
}
