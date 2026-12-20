/* Kod görünümü: bir agent'ın ya da akışın Python karşılığı.
   Tanım bölümü düzenlenebilir ve platformla iki yönlü eşlenir; altındaki döngü, LangChain, MCP ve A2A kodu okunur, indirilip çalıştırılır. */
import {
  agentBul,
  akisBul,
  benYaz,
  bildir,
  dinle,
  dugme,
  durum,
  el,
  ikon,
  ikonDugme,
  iste,
  pencere,
  telefon,
  tercih,
  yay,
} from "./ortak.js";
import {
  agentDegisikligi,
  agentTanimi,
  akisDegisikligi,
  akisTanimi,
  BAS,
  renklendir,
  SON,
  tanimOku,
} from "./kod-uret.js";

const SEKME = {
  agent: [
    ["Python", "agent_python", "Döngünün tamamı, hazır kütüphane yok"],
    ["LangChain", "agent_langchain", "Aynı agent, döngü ve hafıza kütüphaneden"],
    ["MCP", "agent_mcp", "Bu agent'ın araçlarını MCP sunucusu yapar"],
    ["A2A", "agent_a2a", "Agent'ı ağdaki başka agent'lara açar"],
  ],
  akis: [
    ["Python", "akis_python", "Sırayı ve koşulu düz kod belirler"],
    ["LangGraph", "akis_langgraph", "Aynı akış; adımlar düğüm, geçişler kenar"],
  ],
};
const PAKET = {
  agent_python: "requests",
  agent_langchain: "langchain langchain-openai requests",
  agent_mcp: '"mcp>=2" requests',
  agent_a2a: "requests",
  akis_python: "requests",
  akis_langgraph: "langchain langchain-openai requests",
};
/* Çalışan agent'ın hangi satırda olduğunu gösteren işaretler; agent_python.py içindeki yorumlarla aynıdır. */
const ASAMA = {
  model: ["# 1.", "Modele soruldu"],
  hafiza: ["# 2.", "Cevap hafızaya eklendi"],
  arac: ["# 3.", "Araç çalışıyor"],
  onay: ["# İnsan onayı", "İnsan onayı bekleniyor"],
  sonuc: ["# 4.", "Sonuç hafızaya eklendi"],
  bitti: ["# 5.", "Bitti"],
  adim: [null, "Adım"],
};
const dosyalar = new Map();
const dosyaAl = (ad) => {
  if (!dosyalar.has(ad))
    dosyalar.set(
      ad,
      fetch(`kod/${ad}.py`, { cache: "no-cache" })
        .then((c) => {
          if (!c.ok) throw new Error("Kod dosyası açılamadı.");
          return c.text();
        })
        .then((s) => {
          const [bas, k] = s.split(BAS + "\n");
          return { bas, son: k.split(SON + "\n")[1].replace(/^\n+/, "") };
        })
        .catch((e) => {
          dosyalar.delete(ad);
          throw e;
        }),
    );
  return dosyalar.get(ad);
};
export const satirCiz = (parcalar) =>
  el("div", parcalar.length ? parcalar.map(([t, m]) => (t ? el("i.k-" + t, m) : m)) : "\u200b");

/* Kodu baştan sona izlemek için dört durak. Her kod ekranının altında önceki ve sonraki durağa geçilir. */
const YOL = [
  ["dongu", "Döngüyü kur"],
  ["agent/lojistik", "Araç yaz: Sipariş asistanı"],
  ["agent/kredi", "Ekip: Kredi ekip lideri"],
  ["akis/f_mail", "Akış: Gelen mail"],
];
export const duragaGit = (yer) => {
  // Geniş ekranda sohbet ve kod yan yana açılır; telefonda ve ayrı kod penceresinde yalnızca kod.
  const yanYana = yer !== "dongu" && !telefon() && !kodPenceresi;
  durum.kodAc = yanYana;
  location.hash = yanYana ? "#/" + yer : "#/kod/" + yer;
};
export function yolSeridi(yer) {
  const varMi = ([y]) => {
      const [t, id] = y.split("/");
      return t === "dongu" || (t === "agent" ? agentBul : akisBul)(id);
    },
    yol = YOL.filter(varMi),
    i = yol.findIndex(([y]) => y === yer);
  if (i < 0) return null;
  const gecis = (d, sinif, simge) =>
    d &&
    el("button.baglanti." + sinif, { type: "button", onclick: () => duragaGit(d[0]) }, ikon(simge), el("span", d[1]));
  return el(
    "nav.kod-yolu",
    { "aria-label": "Kod yolu" },
    gecis(yol[i - 1], "onceki", "sol") || el("span"),
    el("span.soluk", `Kod yolu ${i + 1} / ${yol.length}`),
    gecis(yol[i + 1], "sonraki", "sag") || el("span"),
  );
}
export const yaziBoyu = (kok, n) => {
  const b = Math.min(26, Math.max(11, (Number(tercih.al("kod-boy")) || 13) + n));
  tercih.yaz("kod-boy", b);
  kok.style.setProperty("--kod-boy", b + "px");
};
/* Kod menüsü en son açılan yere döner. */
export const kodAdiAl = (yer) => tercih.yaz("kod-son", yer);

const paneller = new Map();
export const kodlariSil = () => {
  paneller.clear();
};
export function kodPaneli(tur, id) {
  const anahtar = `${tur}:${id}`;
  if (paneller.has(anahtar)) {
    const p = paneller.get(anahtar);
    p.guncelle();
    return p;
  }
  const bul = () => (tur === "agent" ? agentBul(id) : akisBul(id)),
    uret = () => (tur === "agent" ? agentTanimi : akisTanimi)(bul(), durum.ben.agentlar),
    fark = (metin) =>
      (tur === "agent" ? agentDegisikligi : akisDegisikligi)(tanimOku(metin), bul(), durum.ben.agentlar);
  let secili = SEKME[tur].some(([a]) => a === tercih.al("kod-" + tur)) ? tercih.al("kod-" + tur) : "Python",
    dosya = null,
    saat,
    kirli = false,
    gidiyor = false,
    satirlar = [];
  const yazi = el("textarea.kod-yaz", {
      spellcheck: "false",
      autocapitalize: "off",
      autocomplete: "off",
      "aria-label": "Tanım kodu",
    }),
    boya = el("pre.kod-satirlar", { "aria-hidden": "true" }),
    basYeri = el("pre.kod-satirlar"),
    sonYeri = el("pre.kod-satirlar"),
    durumYeri = el("p.kod-durum", { role: "status" }),
    aciklama = el("span.kod-not");
  const basKap = el("details.kod-bolum", el("summary", "Bağlantı ve araç kaydı", ikon("asagi")), basYeri),
    govde = el(
      ".kod-govde.kaydir",
      basKap,
      el(
        ".kod-bolum.kod-tanim",
        el("h3", "Tanım", el("small", "Burada yaptığın değişiklik platforma, platformdaki değişiklik buraya yansır.")),
        el(".kod-duzenle", boya, yazi),
      ),
      el(".kod-bolum", el("h3", "Çalıştıran kod", aciklama), sonYeri),
    );
  const sekmeler = el(".alt-sekmeler", { role: "tablist", "aria-label": "Kod türü" });
  const bildirDurum = (sinif, metin) => {
    durumYeri.className = "kod-durum" + (sinif ? " " + sinif : "");
    durumYeri.replaceChildren(
      ikon({ iyi: "tik", hata: "uyari", calisiyor: "oynat" }[sinif] || "kalem"),
      el("span", metin),
    );
  };
  const esit = () => bildirDurum("iyi", "Kod ve platform aynı");

  /* Satırlar yalnızca değiştiyse yenilenir; vurgula: dışarıdan gelen değişiklik kısa süre işaretlenir. */
  function boyaCiz(vurgula) {
    const yeni = renklendir(yazi.value),
      imza = yeni.map((l) => l.map((x) => x.join("\u0001")).join("\u0002"));
    let bas = 0,
      son = 0;
    while (bas < imza.length && bas < satirlar.length && imza[bas] === satirlar[bas]) bas++;
    while (son < imza.length - bas && son < satirlar.length - bas && imza.at(-1 - son) === satirlar.at(-1 - son)) son++;
    const eklenen = yeni.slice(bas, yeni.length - son).map(satirCiz);
    for (let n = satirlar.length - son - 1; n >= bas; n--) boya.children[n].remove();
    if (boya.children[bas]) boya.children[bas].before(...eklenen);
    else boya.append(...eklenen);
    const eski = new Set(satirlar),
      degisen = eklenen.filter((_, n) => !eski.has(imza[bas + n]));
    satirlar = imza;
    if (vurgula && degisen.length) {
      degisen.forEach((e) => e.classList.add("yeni-satir"));
      if (document.activeElement !== yazi) degisen[0].scrollIntoView({ block: "center", behavior: "smooth" });
      setTimeout(() => degisen.forEach((e) => e.classList.remove("yeni-satir")), 3000);
    }
  }
  const hataCiz = (e) => {
    boya.querySelector(".hatali")?.classList.remove("hatali");
    if (!e) return;
    if (e.satir) boya.children[e.satir - 1]?.classList.add("hatali");
    bildirDurum("hata", (e.satir ? `Tanımın ${e.satir}. satırı: ` : "") + e.message);
    durumYeri.append(
      dugme("Platformdaki haline dön", "baglanti", () => {
        clearTimeout(saat);
        kirli = false;
        satirlar.length ? ((yazi.value = ""), guncelle(), esit()) : guncelle();
      }),
    );
  };
  async function uygula() {
    clearTimeout(saat);
    if (gidiyor) {
      saat = setTimeout(uygula, 300);
      return;
    }
    if (!bul()) return;
    let d;
    const metin = yazi.value;
    try {
      d = fark(metin);
    } catch (e) {
      return hataCiz(e);
    }
    hataCiz(null);
    if (!Object.keys(d).length) {
      kirli = false;
      return esit();
    }
    gidiyor = true;
    bildirDurum("", "Platforma yazılıyor");
    try {
      const r = await iste("api/komut", { method: "POST", govde: { ad: tur + "_guncelle", arg: { [tur]: id, ...d } } });
      gidiyor = false;
      if (yazi.value === metin) {
        kirli = false;
      }
      benYaz(r.ben);
      yay("degisti");
      if (!kirli)
        bildirDurum(
          "iyi",
          "Platform güncellendi: " +
            Object.keys(d)
              .map(
                (k) =>
                  ({
                    ad: "ad",
                    aciklama: "kart",
                    rol: "rol",
                    talimat: "talimat",
                    bilgi: "bilgi",
                    araclar: "araçlar",
                    ozel_araclar: "kendi araçların",
                    baglilar: "ekip",
                    ornek: "örnek",
                    adimlar: "adımlar",
                  })[k],
              )
              .join(", "),
        );
    } catch (e) {
      gidiyor = false;
      hataCiz(e);
    }
  }
  function guncelle() {
    if (!bul() || gidiyor) return;
    if (kirli) return;
    try {
      if (!Object.keys(fark(yazi.value)).length) return;
    } catch {
      /* yeniden üretilecek */
    }
    const ilk = !satirlar.length,
      yer = yazi.selectionStart;
    yazi.value = uret();
    if (document.activeElement === yazi) yazi.setSelectionRange(yer, yer);
    boyaCiz(!ilk);
    hataCiz(null);
    ilk ? esit() : bildirDurum("iyi", "Platformda değişti, kod güncellendi");
  }
  yazi.addEventListener("input", () => {
    kirli = true;
    boyaCiz();
    bildirDurum("", "Yazmayı bitirince platforma geçer");
    clearTimeout(saat);
    saat = setTimeout(uygula, 1100);
  });
  yazi.addEventListener("blur", () => {
    if (kirli) uygula();
  });
  yazi.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "s") {
      e.preventDefault();
      return uygula();
    }
    const ekle = (s) => {
      e.preventDefault();
      if (!document.execCommand("insertText", false, s)) {
        yazi.setRangeText(s, yazi.selectionStart, yazi.selectionEnd, "end");
        yazi.dispatchEvent(new Event("input"));
      }
    };
    if (e.key === "Enter" && !e.isComposing) {
      const s = yazi.value.slice(0, yazi.selectionStart).split("\n").at(-1),
        g = /^ */.exec(s)[0];
      if (g || /:\s*$/.test(s)) ekle("\n" + g + (/:\s*$/.test(s) ? "    " : ""));
    }
    if (e.key === "Tab" && !e.shiftKey && yazi.selectionStart && !/^\s*$/.test(yazi.value)) ekle("    ");
  });

  async function sec(ad) {
    secili = ad;
    tercih.yaz("kod-" + tur, ad);
    const [, d, not] = SEKME[tur].find(([a]) => a === ad);
    sekmeler.replaceChildren(
      ...SEKME[tur].map(([a]) =>
        el(
          "button",
          { type: "button", role: "tab", "aria-selected": String(a === ad), onclick: () => a !== secili && sec(a) },
          a,
        ),
      ),
    );
    aciklama.textContent = not;
    basKap.hidden = tur === "akis";
    try {
      const s = await dosyaAl(d);
      if (secili !== ad) return;
      dosya = s;
      basYeri.replaceChildren(...renklendir(s.bas.trimEnd()).map(satirCiz));
      sonYeri.replaceChildren(...renklendir(s.son.trimEnd()).map(satirCiz));
    } catch (e) {
      bildir(e.message);
    }
  }
  const tamDosya = () => `${dosya.bas}${BAS}\n${yazi.value.trimEnd()}\n${SON}\n\n\n${dosya.son}`,
    dosyaAdi = () => SEKME[tur].find(([a]) => a === secili)[1];
  const boyut = (n) => yaziBoyu(kok, n);
  async function kopyala() {
    if (!dosya) return;
    try {
      await navigator.clipboard.writeText(tamDosya());
      bildir("Dosyanın tamamı kopyalandı.");
    } catch {
      bildir("Kopyalanamadı. İndir düğmesini kullan.");
    }
  }
  function indir() {
    if (!dosya) return;
    const u = URL.createObjectURL(new Blob([tamDosya()], { type: "text/x-python" })),
      a = el("a", { href: u, download: dosyaAdi() + ".py" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  const yardim = () =>
    pencere(
      "Kodu çalıştır",
      el(
        ".kod-yardim",
        el("p", "Ekrandaki dosya olduğu gibi çalışır."),
        el("h3", "Colab ya da kendi bilgisayarın"),
        el(
          "ol",
          el("li", "MCP ekranında kişisel adresini oluştur ve kopyala."),
          el(
            "li",
            "Kodu kopyala. ",
            el("a", { href: "https://colab.new", target: "_blank", rel: "noopener" }, "Yeni Colab sayfası"),
            " aç ve bir hücreye yapıştır ya da dosyayı indir.",
          ),
          el(
            "li",
            "Önce paketleri kur: ",
            el("code", `pip install ${PAKET[dosyaAdi()]}`),
            " Colab'da başına ünlem işareti koy.",
          ),
          el("li", "Çalıştır, adres sorulunca yapıştır."),
        ),
        secili === "Python" && [
          el("h3", "Koddan platforma"),
          el(
            "p",
            "Dosyada tanımı değiştirdikten sonra ",
            el("code", "yayinla()"),
            " yaz. Agent ya da akış burada da güncellenir. Araç fonksiyonlarının içine gerçek kod yazabilirsin; platforma örnek çıktısı gelir.",
          ),
        ],
        el("h3", "Yapay zekaya yazdır"),
        el(
          "p",
          "Sağdaki asistana ne istediğini yaz ya da Claude Code'u MCP ekranındaki komutla bağla. Yaptığı değişiklik bu koda birkaç saniye içinde gelir.",
        ),
      ),
      [["Tamam", "ana"]],
    );
  const kok = el(
    "section.kod-panel",
    { "aria-label": "Kod" },
    el(
      ".kod-ust",
      sekmeler,
      el(
        ".dugmeler",
        ikonDugme("Yazıyı küçült", "eksib", () => boyut(-1), "simge.yalniz-pc"),
        ikonDugme("Yazıyı büyüt", "artib", () => boyut(1), "simge.yalniz-pc"),
        ikonDugme("Dosyanın tamamını kopyala", "kopya", kopyala),
        ikonDugme("Dosyayı indir", "indir", indir),
        ikonDugme("Nasıl çalıştırırım?", "soru", yardim),
      ),
    ),
    durumYeri,
    govde,
    yolSeridi(`${tur}/${id}`),
  );

  /* Agent çalışırken kodun hangi satırında olduğunu gösterir. Olaylar üst üste gelirse sırayla gösterilir. */
  let kuyruk = [],
    oynuyor = false,
    temizle;
  const isaretli = [];
  const sil = () => {
    while (isaretli.length) isaretli.pop().classList.remove("calisan-satir");
  };
  async function oynat() {
    if (oynuyor) return;
    oynuyor = true;
    clearTimeout(temizle);
    while (kuyruk.length) {
      const o = kuyruk.shift();
      if (!kok.isConnected) {
        kuyruk = [];
        break;
      }
      sil();
      const [isaret, ad] = ASAMA[o.asama],
        bulSatir = (k, f) => [...k.children].findIndex((x) => f(x.textContent));
      const ekle = (k, n, adet = 1) => {
        if (n < 0) return null;
        for (let i = n; i < n + adet && k.children[i]; i++) {
          k.children[i].classList.add("calisan-satir");
          isaretli.push(k.children[i]);
        }
        return k.children[n];
      };
      if (o.arac)
        ekle(
          boya,
          bulSatir(
            boya,
            (x) => x.startsWith(`def ${o.arac}(`) || (/^(ARACLAR =| {4}")/.test(x) && x.includes(`"${o.arac}"`)),
          ),
        );
      if (o.arac === "agent_sor")
        ekle(
          boya,
          bulSatir(boya, (x) => x.startsWith("EKIP =")),
        );
      const e =
        o.asama === "adim"
          ? ekle(
              boya,
              bulSatir(boya, (x) => x.includes(`"ad": ${JSON.stringify(o.adim)}`)),
            )
          : isaret &&
            ekle(
              sonYeri,
              bulSatir(sonYeri, (x) => x.trim().startsWith(isaret)),
              2,
            );
      if (e && document.activeElement !== yazi) {
        const r = e.getBoundingClientRect(),
          g = govde.getBoundingClientRect();
        if (r.top < g.top + 30 || r.bottom > g.bottom - 60)
          govde.scrollTo({ top: govde.scrollTop + r.top - g.top - g.height / 3, behavior: "smooth" });
      }
      bildirDurum(o.asama === "bitti" ? "iyi" : "calisiyor", `${ad}${o.metin ? ": " + o.metin : ""}`);
      await new Promise((r) => setTimeout(r, kuyruk.length > 8 ? 150 : 600));
    }
    oynuyor = false;
    temizle = setTimeout(sil, 4000);
  }
  const p = {
    kok,
    guncelle,
    kosu(o) {
      if (o.id === id && kok.isConnected) {
        kuyruk.push(o);
        oynat();
      }
    },
  };
  boyut(0);
  guncelle();
  sec(secili);
  paneller.set(anahtar, p);
  return p;
}
dinle("ben", () => paneller.forEach((p) => p.guncelle()));
dinle("sessiz", () => paneller.forEach((p) => p.guncelle()));
for (const o of ["kosu", "kosu-uzak"]) dinle(o, (x) => paneller.forEach((p) => p.kosu(x)));

/* Tam ekran kod sayfası. Ayrı pencerede açılırsa menüsüzdür ve ilk pencerede açılan agent'ı izler. */
export const KOD_PENCERE = "studyo-kod",
  kodPenceresi = globalThis.window?.name === KOD_PENCERE;
export const kodPenceresiAc = (tur, id) => {
  const w = open(`${location.pathname}#/kod/${tur}/${id}`, KOD_PENCERE, "popup,width=900,height=1000");
  if (!w) bildir("Tarayıcı yeni pencereyi engelledi. Adres çubuğundan izin ver.");
  else w.focus();
};
/* Üst çubuktaki seçici: döngü, agent'lar ve akışlar. */
export function kodSecici(secili) {
  const grup = (ad, t, l) =>
    l.length > 0 &&
    el(
      "optgroup",
      { label: ad },
      l.map((x) => el("option", { value: `${t}/${x.id}`, selected: `${t}/${x.id}` === secili }, x.ad)),
    );
  return el(
    "select.kod-sec",
    {
      "aria-label": "Hangi kod",
      onchange: (e) => {
        location.hash = "#/kod/" + e.target.value;
      },
    },
    el("option", { value: "dongu", selected: secili === "dongu" }, "Döngüyü kur"),
    grup("Agent'lar", "agent", durum.ben.agentlar),
    grup("Akışlar", "akis", durum.ben.akislar),
  );
}
/* "#/kod" adresi son açılan yere, ilk kez açılıyorsa döngüye gider. */
export function kodYeri(tur, id) {
  if (tur === "dongu" || SEKME[tur]) return [tur, id];
  const [t, i] = (tercih.al("kod-son") || "dongu").split("/"),
    y = t !== "dongu" && (t === "agent" ? agentBul : akisBul)(i) ? [t, i] : ["dongu"];
  history.replaceState(null, "", "#/kod/" + y.join("/"));
  return y;
}
export function kodSayfasi(tur, id) {
  const o = tur === "agent" ? agentBul(id) : akisBul(id);
  if (!o)
    return el(
      ".bos",
      ikon("kod"),
      el("p", "Gösterilecek agent ya da akış yok."),
      el("a", { href: "#/agentlar" }, "Agent listesine git"),
    );
  kodAdiAl(`${tur}/${id}`);
  const p = kodPaneli(tur, id),
    kok = el(".kod-sayfa", p.kok),
    secim = el("span"),
    adlar = () => JSON.stringify([durum.ben.agentlar, durum.ben.akislar].map((l) => l.map((x) => x.ad)));
  let imza;
  const doldur = () => {
    if (imza === adlar()) return;
    imza = adlar();
    secim.replaceChildren(kodSecici(`${tur}/${id}`));
  };
  doldur();
  kok.sol = [ikon("kod"), secim];
  kok.eylem = [
    !kodPenceresi && dugme("Ayrı pencere", "ikincil.yalniz-pc", () => kodPenceresiAc(tur, id), "ayri"),
    !kodPenceresi &&
      dugme(
        tur === "agent" ? "Agent'ı aç" : "Akışı aç",
        "ikincil",
        () => (location.hash = `#/${tur}/${id}`),
        tur === "agent" ? "robot" : "akis",
      ),
  ].filter(Boolean);
  kok.tazele = () => {
    if (!(tur === "agent" ? agentBul(id) : akisBul(id))) return false;
    doldur();
    p.guncelle();
    return true;
  };
  return kok;
}
