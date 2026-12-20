/* Akış listesi ve akış tuvali. Adımlar yukarıdan aşağı kendiliğinden yerleşir; artı düğmesi araya adım ekler. */
import {
  agentBul,
  akisBul,
  alan,
  avatar,
  dugme,
  durum,
  el,
  eminMisin,
  fazlaMenu,
  ikon,
  ikonDugme,
  komut,
  pencere,
  telefon,
  yan,
} from "./ortak.js";
import { ADIM_IKON, adimAvatar, akisKos } from "./sohbet.js";
import { paylas } from "./agentlar.js";
import { kodPaneli, kodPenceresiAc } from "./kod.js";

const W = 236,
  H = 74,
  GY = 58,
  GX = 40,
  SVG = "http://www.w3.org/2000/svg";
const TUR = {
  agent: ["Agent", "Bir agent'a görev verir"],
  kosul: ["Koşul", "Evet ve hayır kollarına ayrılır"],
  paralel: ["Aynı anda", "Kolları aynı anda çalıştırır"],
  onay: ["İnsan onayı", "Sana sorar, reddedersen akış durur"],
  metin: ["Metin", "Önceki çıktılardan metin kurar"],
};

export function akisListesi(asistanaYaz) {
  const yeni = async () => {
    const r = await komut("akis_olustur", {
      ad: `Yeni akış ${durum.ben.akislar.length + 1}`,
      adimlar: [{ tur: "agent", ad: "İlk adım", agent: durum.ben.agentlar[0]?.id, metin: "{{girdi}}" }],
    });
    if (r) location.hash = "#/" + r.hedef.replace(":", "/");
  };
  const mini = (l) =>
    el(
      "span.mini",
      l.map((a) => adimAvatar(a, "mini-adim")),
    );
  return el(
    ".sayfa",
    el(
      "header.sayfa-ust",
      el("div", el("h1", "Akışlar"), el("p", "Agent'ları, koşulları ve onayları sıraya koy.")),
      el(
        ".dugmeler",
        dugme("Asistana kurdur", "ana", () => asistanaYaz("Şu işi yapan bir akış kur: ", true), "sihir"),
        durum.ben.agentlar.length > 0 && dugme("Boş akış", "ikincil", yeni, "arti"),
      ),
    ),
    durum.ben.akislar.length
      ? el(
          ".akis-listesi",
          durum.ben.akislar.map((a) =>
            el(
              "a.akis-kart",
              { href: "#/akis/" + a.id },
              avatar(a, "buyuk"),
              el("span.akis-kart-yazi", el("b", a.ad), el("p", a.aciklama)),
              mini(a.adimlar),
            ),
          ),
        )
      : el(".bos", ikon("akis"), el("p", "Henüz akışın yok. Asistana yapılacak işi anlat ya da boş akışla başla.")),
  );
}

const sade = (l) =>
  l.map(({ id, evet, hayir, kollar, ...a }) => ({
    ...a,
    ...(evet ? { evet: sade(evet), hayir: sade(hayir) } : {}),
    ...(kollar ? { kollar: kollar.map(sade) } : {}),
  }));
const dallar = (a) => (a.tur === "kosul" ? [a.evet, a.hayir] : a.tur === "paralel" ? a.kollar : null);
const gez = (l, f) =>
  l.forEach((a, i) => {
    f(a, l, i);
    dallar(a)?.forEach((d) => gez(d, f));
  });

/* Adımların yerini hesaplar: düğümler, çizgiler ve artı düğmeleri. */
function yerlestir(adimlar) {
  const d = [],
    c = [],
    e = [];
  const en = (l) =>
    Math.max(
      W,
      ...l.map((a) => {
        const k = dallar(a);
        return k ? k.reduce((t, x) => t + en(x) + GX, -GX) : W;
      }),
    );
  function koy(l, x, y, ilk, dal) {
    let nereden = ilk; // { x, y, id }
    l.forEach((a, i) => {
      c.push({ ...nereden, x2: x, y2: y, kime: a.id });
      e.push({ x, y: y - GY / 2, liste: l, sira: i, dal });
      d.push({ a, x: x - W / 2, y });
      nereden = { x, y: y + H, kimden: a.id };
      const k = dallar(a);
      if (k) {
        const g = k.map(en),
          top = g.reduce((t, w) => t + w + GX, -GX),
          y2 = y + H + GY + 14;
        let bx = x - top / 2,
          alt = y2;
        const uc = [];
        k.forEach((dl, n) => {
          const cx = bx + g[n] / 2;
          bx += g[n] + GX;
          const etiket = a.tur === "kosul" ? (n ? "Hayır" : "Evet") : null;
          const s = koy(dl, cx, y2, { x, y: y + H, kimden: a.id, etiket, dalNo: n }, true);
          uc.push(s);
          alt = Math.max(alt, s.y);
        });
        const by = alt + GY / 2 + 10;
        uc.forEach((s, n) => {
          if (!k[n].length) {
            e.push({ x: s.gx, y: y2 + 6, liste: k[n], sira: 0, dal: true });
            c.push({ x, y: y + H, x2: s.gx, y2: y2 - 8, kimden: a.id, etiket: s.etiket, dalNo: n });
            c.push({ x: s.gx, y: y2 - 8, x2: x, y2: by, kimden: a.id, dalNo: n });
          } else {
            e.push({ x: s.x, y: s.y + 18, liste: k[n], sira: k[n].length, dal: true });
            c.push({ ...s, x2: x, y2: by, birlesme: true });
          }
        });
        nereden = { x, y: by, kimden: a.id, birlesti: true };
      }
      y = nereden.y + GY;
    });
    return l.length ? nereden : { ...ilk, gx: x, y: y - GY / 2 };
  }
  const gen = en(adimlar) + 80,
    s = koy(adimlar, gen / 2, 46 + GY, { x: gen / 2, y: 46, kimden: "girdi" }),
    alt = (adimlar.length ? s.y : 46) + GY;
  c.push({
    x: gen / 2,
    y: adimlar.length ? s.y : 46,
    x2: gen / 2,
    y2: alt,
    kimden: s.kimden,
    birlesti: s.birlesti,
    kime: "son",
  });
  e.push({ x: gen / 2, y: alt - GY / 2, liste: adimlar, sira: adimlar.length });
  return { d, c, e, gen, boy: alt + 60, alt };
}

let olcek = 1;
const OLCEK = [0.25, 1.4];
export function akisSayfasi(id, kayitGirdi) {
  const f = akisBul(id);
  if (!f)
    return el(
      ".bos",
      ikon("akis"),
      el("p", "Bu akış artık yok."),
      el("a", { href: "#/akislar" }, "Akış listesine dön"),
    );
  let adimlar = structuredClone(f.adimlar),
    secili = null,
    kontrol = null;
  const durumlar = new Map();
  const tuval = el(".tuval"),
    alanim = el(".tuval-kaydir", { tabindex: 0, "aria-label": "Akış tuvali" }, tuval);
  // Sağ paneldeki iki sekme: Çalıştır (girdi ve adımlar) ve Düzenle (seçili adım ya da akışın kendisi).
  const calKap = el(".sekme-govde.kaydir"),
    duzKap = el(".sekme-govde.kaydir");
  const girdi = el("textarea", {
      rows: telefon() ? 3 : 5,
      maxlength: 6000,
      value: kayitGirdi || f.ornek,
      "aria-label": "Akışın girdisi",
    }),
    iz = el("ol.iz"),
    ozet = el("p.soluk");
  const calis = dugme("Çalıştır", "ana", () => calistir(), "oynat"),
    dur = dugme("Durdur", "ikincil", () => kontrol?.abort(), "dur");
  dur.hidden = true;
  const ustCalis = el("button.ana", { type: "button", onclick: () => (kontrol ? kontrol.abort() : calistir()) }),
    ustDuzenle = dugme(
      "Düzenle",
      "ikincil",
      () => {
        duzCiz();
        yan.degistir("duzenle");
      },
      "ayar",
    );
  ustDuzenle.dataset.sekme = "duzenle";
  const ustCiz = () =>
    ustCalis.replaceChildren(ikon(kontrol ? "dur" : "oynat"), el("span", kontrol ? "Durdur" : "Çalıştır"));
  calKap.append(alan("Girdi", girdi), el(".dugmeler", calis, dur), iz, ozet);
  ustCiz();

  async function kaydet(yeniSecim) {
    const r = await komut("akis_guncelle", { akis: id, adimlar: sade(adimlar) }, true);
    adimlar = structuredClone(akisBul(id).adimlar);
    durumlar.clear();
    if (yeniSecim !== undefined) secili = yeniSecim;
    ciz();
    if (!r) duzCiz();
    return r;
  }
  const adVer = (t) => {
    const adlar = new Set();
    gez(adimlar, (a) => adlar.add(a.ad.toLocaleLowerCase("tr")));
    let n = 1,
      a = t;
    while (adlar.has(a.toLocaleLowerCase("tr"))) a = `${t} ${++n}`;
    return a;
  };
  async function ekle({ liste, sira, dal }) {
    if (kontrol) return;
    let tur;
    await new Promise((coz) => {
      const p = pencere(
        "Adım ekle",
        el(
          ".secenekler",
          Object.entries(TUR)
            .filter(([t]) => !dal || !["kosul", "paralel"].includes(t))
            .map(([t, [y, a]]) =>
              el(
                "button.secenek",
                {
                  type: "button",
                  onclick: (e) => {
                    tur = t;
                    e.currentTarget.closest("dialog").querySelector("header button").click();
                  },
                },
                avatar({ ikon: ADIM_IKON[t] }),
                el("span", el("b", y), el("small", a)),
              ),
            ),
        ),
      );
      p.then(coz);
    });
    if (!tur) return;
    const ag = durum.ben.agentlar[0]?.id,
      ad = adVer(TUR[tur][0] + " adımı"),
      y = {
        agent: { agent: ag, metin: sira ? "{{onceki}}" : "{{girdi}}" },
        kosul: { kosul_turu: "yapay_zeka", deger: "Metin olumlu mu?", evet: [], hayir: [] },
        onay: { metin: "Devam edilsin mi?" },
        metin: { metin: "{{onceki}}" },
        paralel: {},
      }[tur];
    if (tur === "paralel")
      y.kollar = [1, 2].map((n) => [{ tur: "agent", ad: adVer(`Kol ${n}`), agent: ag, metin: "{{onceki}}" }]);
    liste.splice(sira, 0, { tur, ad, ...y });
    await kaydet(ad);
    duzCiz();
    yan.ac("duzenle");
  }

  /* Tuval: yapı (adımlar, yerleri) değişmedikçe öğeler yeniden kurulmaz, yalnızca durumları güncellenir.
     Böylece çalışırken renk ve çizgi değişimleri geçişli olur. */
  let iskelet = null;
  const altYazi = (a, d, ag) =>
    d
      ? {
          calisiyor: "çalışıyor",
          bekliyor: "sıra sende",
          bitti: a.tur === "kosul" ? d.cikti : "bitti",
          red: "reddedildi",
          hata: "hata",
        }[d.durum]
      : a.tur === "agent"
        ? ag?.ad || "Agent silinmiş"
        : a.tur === "kosul"
          ? a.kosul_turu === "icerir"
            ? `"${a.deger}" geçiyor mu?`
            : a.deger
          : a.tur === "onay"
            ? "İnsan onayı"
            : a.tur === "paralel"
              ? "Aynı anda çalışır"
              : "Metin";
  function kur(y) {
    const svg = document.createElementNS(SVG, "svg"),
      yollar = [],
      etiketler = [],
      dugumler = new Map();
    svg.setAttribute("width", y.gen);
    svg.setAttribute("height", y.boy);
    svg.setAttribute("aria-hidden", "true");
    const parca = [svg];
    for (const c of y.c) {
      const p = document.createElementNS(SVG, "path"),
        o = (c.y + c.y2) / 2;
      p.setAttribute(
        "d",
        c.x === c.x2 ? `M${c.x} ${c.y}V${c.y2}` : `M${c.x} ${c.y}C${c.x} ${o} ${c.x2} ${o} ${c.x2} ${c.y2}`,
      );
      svg.append(p);
      yollar.push(p);
      if (c.etiket) {
        const e = el("span.dal-etiket", c.etiket);
        e.style.left = (c.x + c.x2) / 2 + "px";
        e.style.top = o + "px";
        parca.push(e);
        etiketler.push([e, c]);
      }
    }
    const uc = (metin, i, ust) => {
        const u = el("span.uc", ikon(i), metin);
        u.style.left = y.gen / 2 + "px";
        u.style.top = ust + "px";
        return u;
      },
      son = uc("Sonuç", "bayrak", y.alt);
    parca.push(uc("Girdi", "mail", 10), son);
    for (const { a, x, y: t } of y.d) {
      const ag = a.tur === "agent" && agentBul(a.agent),
        alt = el("small");
      const b = el(
        `button.dugum.${a.tur}`,
        {
          type: "button",
          onclick: () => {
            secili = a.ad;
            ciz();
            duzCiz();
            yan.ac("duzenle");
          },
        },
        a.tur === "agent" && !ag ? el("span.karo.eksik", ikon("uyari")) : adimAvatar(a),
        el("span.dugum-yazi", el("b", a.ad), alt),
      );
      b.style.left = x + "px";
      b.style.top = t + "px";
      parca.push(b);
      dugumler.set(a.id, { b, alt, a, ag });
    }
    for (const e of y.e) {
      const b = ikonDugme("Araya adım ekle", "arti", () => ekle(e), "arti");
      b.style.left = e.x + "px";
      b.style.top = e.y + "px";
      parca.push(b);
    }
    tuval.replaceChildren(...parca);
    tuval.style.width = y.gen + "px";
    tuval.style.height = y.boy + "px";
    return {
      adimlar,
      imza: JSON.stringify(y.d.map((d) => [d.a.id, d.x, d.y])) + y.c.length,
      yollar,
      etiketler,
      dugumler,
      son,
    };
  }
  function ciz() {
    const y = yerlestir(adimlar),
      imza = JSON.stringify(y.d.map((d) => [d.a.id, d.x, d.y])) + y.c.length;
    if (!iskelet || iskelet.adimlar !== adimlar || iskelet.imza !== imza) iskelet = kur(y);
    y.c.forEach((c, i) => {
      const hedef = durumlar.get(c.kime)?.durum,
        k = durumlar.get(c.kimden),
        kapali = k?.secilen && c.dalNo !== undefined && (c.dalNo === 0 ? "evet" : "hayir") !== k.secilen;
      iskelet.yollar[i].setAttribute(
        "class",
        kapali
          ? "kapali"
          : hedef === "calisiyor" || hedef === "bekliyor"
            ? "akiyor"
            : hedef || (k?.durum === "bitti" && !c.birlesti)
              ? "gecti"
              : "",
      );
    });
    for (const [e, c] of iskelet.etiketler) {
      const k = durumlar.get(c.kimden);
      e.classList.toggle("kapali", !!(k?.secilen && (c.dalNo === 0 ? "evet" : "hayir") !== k.secilen));
    }
    for (const { b, alt, a, ag } of iskelet.dugumler.values()) {
      const d = durumlar.get(a.id);
      if (d?.durum) b.dataset.durum = d.durum;
      else delete b.dataset.durum;
      b.setAttribute("aria-pressed", String(secili === a.ad));
      alt.textContent = altYazi(a, d, ag);
    }
    iskelet.son.classList.toggle("bitti", durumlar.get("son")?.durum === "bitti");
    tuval.style.zoom = olcek;
  }

  /* Hiçbir adım seçili değilken akışın kendi ayarları görünür. */
  function akisAyari() {
    const g = akisBul(id) || f,
      yaz = (d, sessiz = true) => komut("akis_guncelle", { akis: id, ...d }, sessiz);
    return el(
      ".form",
      el("p.soluk", "Bir adımı düzenlemek için tuvalde ona dokun. Araya adım eklemek için artı düğmelerini kullan."),
      alan(
        "Akışın adı",
        el("input", {
          maxlength: 60,
          value: g.ad,
          onchange: (e) => e.target.value.trim() && yaz({ ad: e.target.value.trim() }, false),
        }),
      ),
      alan(
        "Ne yaptığı",
        el("textarea", {
          rows: 2,
          maxlength: 240,
          value: g.aciklama || "",
          onchange: (e) => yaz({ aciklama: e.target.value }, false),
        }),
      ),
      alan(
        "Örnek girdi",
        el("textarea", {
          rows: 4,
          maxlength: 3000,
          value: g.ornek || "",
          onchange: (e) => yaz({ ornek: e.target.value }),
        }),
        "Çalıştır sekmesinde hazır gelen metin.",
      ),
    );
  }
  function adimAyari() {
    let a, liste, sira;
    gez(adimlar, (x, l, i) => {
      if (x.ad === secili) {
        a = x;
        liste = l;
        sira = i;
      }
    });
    if (!a) return akisAyari();
    const d = durumlar.get(a.id),
      onceki = [];
    gez(adimlar, (x) => x !== a && onceki.push(x.ad));
    const metin = (etiket, ad, not, satir = 4) => {
      const t = el("textarea", {
        rows: satir,
        maxlength: ad === "deger" ? 300 : 2000,
        value: a[ad] || "",
        onchange: (e) => {
          a[ad] = e.target.value;
          kaydet();
        },
      });
      return [
        alan(etiket, t, not),
        ad === "metin" &&
          a.tur !== "onay" &&
          el(
            ".parcalar",
            el("small", "Ekle:"),
            ["girdi", "onceki", ...onceki].map((o) =>
              dugme({ girdi: "Girdi", onceki: "Önceki çıktı" }[o] || o, "parca", () => {
                t.setRangeText(`{{${o}}}`, t.selectionStart, t.selectionEnd, "end");
                t.dispatchEvent(new Event("change"));
              }),
            ),
          ),
      ];
    };
    const sil = async () => {
      if (
        !dallar(a)?.some((k) => k.length) ||
        (await eminMisin("Adım silinsin mi?", "Kollarındaki adımlar da silinir."))
      ) {
        liste.splice(sira, 1);
        await kaydet(null);
        duzCiz();
      }
    };
    const tasi = async (n) => {
      liste.splice(sira, 1);
      liste.splice(sira + n, 0, a);
      await kaydet();
      duzCiz();
    };
    return el(
      ".form",
      el(
        ".bolum-ust",
        el(
          "div",
          el(
            "button.geri.baglanti",
            {
              type: "button",
              onclick: () => {
                secili = null;
                ciz();
                duzCiz();
              },
            },
            ikon("sol"),
            "Akışın ayarları",
          ),
          el("h3", TUR[a.tur][0]),
        ),
        el(
          ".dugmeler",
          sira > 0 && ikonDugme("Yukarı taşı", "yukari", () => tasi(-1)),
          sira < liste.length - 1 && ikonDugme("Aşağı taşı", "asagiok", () => tasi(1)),
          ikonDugme("Adımı sil", "cop", sil),
        ),
      ),
      alan(
        "Adı",
        el("input", {
          maxlength: 60,
          value: a.ad,
          onchange: async (e) => {
            const y = e.target.value.trim();
            if (!y) return;
            const eski = a.ad;
            a.ad = y;
            gez(adimlar, (x) => {
              for (const k of ["metin", "deger"]) if (x[k]) x[k] = x[k].replaceAll(`{{${eski}}}`, `{{${y}}}`);
            });
            await kaydet(y);
            duzCiz();
          },
        }),
      ),
      a.tur === "agent" && [
        alan(
          "Agent",
          el(
            "select",
            {
              onchange: (e) => {
                a.agent = e.target.value;
                kaydet();
              },
            },
            !agentBul(a.agent) && el("option", { value: "" }, "Agent silinmiş, yenisini seç"),
            durum.ben.agentlar.map((x) => el("option", { value: x.id, selected: x.id === a.agent }, x.ad)),
          ),
        ),
        metin("Görevi", "metin", "Agent yalnızca bu metni görür.", 6),
      ],
      a.tur === "kosul" && [
        alan(
          "Nasıl karar verilsin?",
          el(
            "select",
            {
              onchange: (e) => {
                a.kosul_turu = e.target.value;
                kaydet();
              },
            },
            [
              ["icerir", "Önceki çıktıda kelime ara (kod)"],
              ["yapay_zeka", "Soruyu modele sor (yapay zeka)"],
            ].map(([v, y]) => el("option", { value: v, selected: v === a.kosul_turu }, y)),
          ),
        ),
        metin(a.kosul_turu === "icerir" ? "Aranacak kelime" : "Evet ya da hayır sorusu", "deger", null, 2),
      ],
      a.tur === "onay" && metin("Sana ne sorulsun?", "metin", null, 2),
      a.tur === "metin" && metin("Metin", "metin", null, 6),
      a.tur === "paralel" && [
        el("p.soluk", "Kolların çıktıları birleşip sonraki adıma gider."),
        a.kollar.length < 4 &&
          dugme(
            "Kol ekle",
            "ikincil",
            async () => {
              a.kollar.push([
                {
                  tur: "agent",
                  ad: adVer(`Kol ${a.kollar.length + 1}`),
                  agent: durum.ben.agentlar[0]?.id,
                  metin: "{{onceki}}",
                },
              ]);
              await kaydet();
              duzCiz();
            },
            "arti",
          ),
        a.kollar.length > 2 &&
          dugme(
            "Son kolu sil",
            "ikincil",
            async () => {
              a.kollar.pop();
              await kaydet();
              duzCiz();
            },
            "cop",
          ),
      ],
      d?.cikti && [el("h3", "Son çıktısı"), el("p.cikti", d.cikti)],
    );
  }
  const duzCiz = () => {
    const u = duzKap.scrollTop;
    duzKap.replaceChildren(adimAyari());
    duzKap.scrollTop = u;
  };
  async function calistir() {
    const metin = girdi.value.trim();
    yan.ac("calistir");
    if (kontrol) return;
    if (!metin) return girdi.focus();
    kontrol = new AbortController();
    calis.hidden = true;
    dur.hidden = false;
    ustCiz();
    ozet.textContent = "";
    iz.replaceChildren();
    durumlar.clear();
    ciz();
    kok.classList.add("calisiyor");
    const r = await akisKos({
      akis: { ...f, ...akisBul(id), adimlar },
      girdi: metin,
      kap: iz,
      iptal: kontrol,
      dugum: (d, x) => {
        durumlar.set(d, { ...durumlar.get(d), ...x });
        ciz();
        if (x.durum === "calisiyor" || x.durum === "bekliyor") {
          const b = tuval.querySelector(`[data-durum="${x.durum}"]:not(.paralel)`);
          if (b) odakla(b);
        }
      },
    });
    kontrol = null;
    calis.hidden = false;
    dur.hidden = true;
    ustCiz();
    kok.classList.remove("calisiyor");
    ozet.textContent = `${(r.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn, ${r.sayac.model} model çağrısı, ${r.sayac.token.toLocaleString("tr-TR")} token`;
    if (r.durum === "bitti") {
      durumlar.set("son", { durum: "bitti" });
      ciz();
    }
    calKap.querySelector(".sonuc")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  /* Çalışan adım görünmüyorsa tuvali ona kaydırır. */
  function odakla(b) {
    const y = b.offsetTop * olcek,
      x = b.offsetLeft * olcek,
      h = alanim.clientHeight,
      w = alanim.clientWidth;
    if (
      y < alanim.scrollTop ||
      y + 90 > alanim.scrollTop + h ||
      x < alanim.scrollLeft ||
      x + 120 > alanim.scrollLeft + w
    )
      alanim.scrollTo({ top: y - h / 2 + 37 * olcek, left: x - w / 2 + 118 * olcek, behavior: "smooth" });
  }
  const olcekle = (n) => {
    olcek = Math.min(OLCEK[1], Math.max(OLCEK[0], Math.round(n * 100) / 100));
    tuval.style.zoom = olcek;
  };
  const buyut = (n) => olcekle(Math.round((olcek + n) * 10) / 10);
  /* Bütün akışı görünen alana sığdırır; büyütmez. */
  const sigdir = () => {
    const w = alanim.clientWidth - 24,
      h = alanim.clientHeight - 24,
      g = parseFloat(tuval.style.width),
      b = parseFloat(tuval.style.height);
    if (w > 0 && h > 0) olcekle(Math.min(1, w / g, h / b));
    alanim.scrollTo({ top: 0, left: (alanim.scrollWidth - alanim.clientWidth) / 2 });
  };
  ciz();
  duzCiz();
  requestAnimationFrame(() => {
    if (telefon() || parseFloat(tuval.style.width) > alanim.clientWidth) sigdir();
    else alanim.scrollLeft = (alanim.scrollWidth - alanim.clientWidth) / 2;
  });
  const kok = el(
    ".akis-sayfa",
    el(
      ".tuval-kap",
      alanim,
      el(
        ".yakinlas",
        ikonDugme("Uzaklaştır", "eksib", () => buyut(-0.1)),
        ikonDugme("Ekrana sığdır", "sigdir", sigdir),
        ikonDugme("Yakınlaştır", "artib", () => buyut(0.1)),
      ),
    ),
  );
  kok.yan = [
    { id: "calistir", ad: "Çalıştır", govde: calKap },
    { id: "duzenle", ad: "Düzenle", govde: duzKap },
    {
      id: "kod",
      ad: "Kod",
      govde: kodPaneli("akis", id).kok,
      eylem: [ikonDugme("Kodu ayrı pencerede aç", "ayri", () => kodPenceresiAc("akis", id), "simge.yalniz-pc")],
    },
  ];
  const kodu = dugme("Kod", "ikincil", () => yan.degistir("kod"), "kod");
  kodu.dataset.sekme = "kod";
  kok.sol = [avatar(f), el("div", el("h1", f.ad), el("p", f.aciklama))];
  kok.eylem = [
    ustCalis,
    kodu,
    ustDuzenle,
    fazlaMenu([
      ["Vitrinde paylaş", "paylas", () => paylas("akis", id)],
      [
        "Akışı sil",
        "cop",
        async () => {
          if (
            (await eminMisin("Akış silinsin mi?", `"${f.ad}" silinir.`)) &&
            (await komut("akis_sil", { akis: id }, true))
          )
            location.hash = "#/akislar";
        },
        true,
      ],
    ]),
  ];
  kok.birak = () => kontrol?.abort();
  kok.mesgul = () => !!kontrol;
  return kok;
}
