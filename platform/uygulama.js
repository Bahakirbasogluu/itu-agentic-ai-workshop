/* Giriş, kabuk, yönlendirme ve arayüz asistanı. */
import {
  $,
  agentBul,
  alan,
  benYaz,
  bildir,
  cekKapat,
  dinle,
  dugme,
  durum,
  el,
  geriAl,
  ikon,
  ikonDugme,
  iste,
  klavyeyiIzle,
  komut,
  temaUygula,
  tercih,
  yan,
  yay,
  yenile,
} from "./ortak.js";
import { agentCalistir, mcp } from "./motor.js";
import { ASISTAN, asistanAraclari, asistanMetni } from "./asistan.js";
import { sohbetKutusu } from "./sohbet.js";
import { ASISTAN_ONERI, asistanBagla, onbellekSil, sayfaCiz } from "./paneller.js";
import { agentaYolla, agentListesi, agentSayfasi, sohbetleriSil } from "./agentlar.js";
import { akisListesi, akisSayfasi } from "./akislar.js";
import { gecmis, mcpSayfasi, sinif, vitrin } from "./sinif.js";
import { kodlariSil, kodPenceresi, kodSayfasi, kodYeri } from "./kod.js";
import { donguSayfasi } from "./dongu.js";

const kok = $("#kok");
const VARSAYILAN = {
  mod: "acik",
  vurgu: "#F4B95F",
  zemin: null,
  yazi_tipi: "afis",
  kose: "yumusak",
  yogunluk: "rahat",
  yazi_boyu: 16,
  desen: "yok",
  menu_yeri: "sol",
};
let icerik,
  acikGorunum,
  asistan,
  asistanYeri,
  yanUst,
  yanGovde,
  asistanEylem,
  seridim,
  menum,
  cubuk,
  bilinenKayit = null;
/* Sağ panelde görünen: "asistan" ya da açık ekranın bir içeriği (ayarlar, calistir, duzenle). donus: içerik kapanınca asistana mı dönülecek. */
let gorunen = "asistan",
  donus = null;
let panelOlcer, genislikUygula;
/* Aynı tarayıcıdaki pencereler birbirine haber verir: değişiklik, çalışan satır ve açık agent. */
const kanal = globalThis.BroadcastChannel ? new BroadcastChannel("studyo") : null;

/* ---- giriş ---- */
function girisEkrani() {
  temaUygula(VARSAYILAN);
  document.title = "Agent Stüdyosu | İTÜ Agentic AI Workshop";
  yanUst = null;
  const oda = /[#&]oda=([\w-]{4,60})/.exec(location.hash)?.[1] || "";
  let yeni = !localStorageOku("hesap-var");
  const ad = el("input", {
      autocomplete: "username",
      autocapitalize: "none",
      spellcheck: "false",
      maxlength: 24,
      required: true,
    }),
    sifreAlani = (yeniMi) =>
      el("input", {
        type: "password",
        autocomplete: yeniMi ? "new-password" : "current-password",
        minlength: yeniMi ? 8 : null,
        maxlength: 128,
        required: true,
        "aria-label": "Şifre",
      }),
    sifreYeri = el("div"),
    kod = el("input", {
      autocomplete: "off",
      autocapitalize: "characters",
      spellcheck: "false",
      maxlength: 60,
      value: oda,
    }),
    hata = el("p.form-hata", { role: "alert" }),
    yolla = el("button.ana.genis", { type: "submit" });
  const kodAlani = alan("Oda kodu", kod, "Sahnedeki ekranda yazıyor."),
    adNotu = el("small", "Takma ad olabilir, gerçek adını yazman gerekmez."),
    sifreNotu = el("small", "En az 8 karakter. Başka yerde kullandığın bir şifreyi yazma."),
    sec = el(".sekmeler", { role: "tablist" });
  const ciz = () => {
    sec.replaceChildren(
      ...[
        [true, "Hesap aç"],
        [false, "Giriş yap"],
      ].map(([d, y]) =>
        el(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": String(d === yeni),
            onclick: () => {
              yeni = d;
              hata.textContent = "";
              ciz();
            },
          },
          y,
        ),
      ),
    );
    kodAlani.hidden = !yeni || !!oda;
    adNotu.hidden = sifreNotu.hidden = !yeni;
    kod.required = yeni;
    sifreYeri.replaceChildren(sifreAlani(yeni));
    yolla.textContent = yeni ? "Hesabımı aç" : "Giriş yap";
  };
  const form = el(
    "form.giris-form",
    {
      onsubmit: async (e) => {
        e.preventDefault();
        hata.textContent = "";
        yolla.disabled = true;
        try {
          const ben = await iste(yeni ? "api/kayit-ol" : "api/giris", {
            method: "POST",
            govde: {
              ad: ad.value.trim(),
              parola: sifreYeri.firstChild.value,
              ...(yeni ? { kod: kod.value.trim() } : {}),
            },
          });
          localStorageYaz("hesap-var", "1");
          history.replaceState(null, "", location.pathname + "#/sayfa/ana");
          await basla(ben);
        } catch (h) {
          hata.textContent = h.message;
          if (h.durum === 403 && oda) kodAlani.hidden = false;
        } finally {
          yolla.disabled = false;
        }
      },
    },
    sec,
    el("label.alan", el("span", "Kullanıcı adı"), adNotu, ad),
    el("label.alan", el("span", "Şifre"), sifreNotu, sifreYeri),
    kodAlani,
    yolla,
    hata,
  );
  ciz();
  kok.className = "giris";
  kok.replaceChildren(
    el(
      "section.giris-afis",
      el("span.bant", "Workshop"),
      el("h1", "Agent Stüdyosu"),
      el("p", "Kendi agent'ını kur, agent ekiplerini çalıştır, akış tasarla."),
      afisCizimi(),
      el("p.giris-alt", "İTÜ Yapay Zeka Kulübü, 24 Aralık 2026"),
    ),
    el(
      "section.giris-kap",
      form,
      el(
        "p.soluk",
        "Hesabın ve yazdıkların workshop sunucusunda tutulur, workshop'tan sonra silinir. Kişisel ya da gizli bilgi yazma. ",
        el("a", { href: "basit/" }, "Hesapsız sade sürümü aç"),
      ),
    ),
  );
  if (matchMedia("(pointer:fine)").matches) ad.focus({ preventScroll: true });
}
/* Girişteki çizim: bir görev üç agent'a dağılıyor, sarı kutu insanı gösteriyor. */
function afisCizimi() {
  const N = "http://www.w3.org/2000/svg",
    s = document.createElementNS(N, "svg");
  s.setAttribute("viewBox", "0 0 360 210");
  s.setAttribute("class", "afis-cizim");
  s.setAttribute("aria-hidden", "true");
  const p = (d, c) => {
    const x = document.createElementNS(N, "path");
    x.setAttribute("d", d);
    x.setAttribute("class", c);
    s.append(x);
  };
  [
    "M180 44C180 80 60 70 60 104",
    "M180 44V104",
    "M180 44C180 80 300 70 300 104",
    "M60 144C60 172 180 160 180 182",
    "M180 144V182",
    "M300 144C300 172 180 160 180 182",
  ].forEach((d, i) => p(d, "hat h" + i));
  for (const [x, y, c, i] of [
    [180, 24, "", "ekip"],
    [60, 124, "", "grafik"],
    [180, 124, "", "dunya"],
    [300, 124, "", "kalkan"],
    [180, 190, "insan", "el"],
  ]) {
    const r = document.createElementNS(N, "rect");
    for (const [k, v] of Object.entries({ x: x - 22, y: y - 20, width: 44, height: 40, rx: 6, class: "kutu " + c }))
      r.setAttribute(k, v);
    const g = ikon(i, c);
    for (const [k, v] of Object.entries({ x: x - 11, y: y - 11, width: 22, height: 22 })) g.setAttribute(k, v);
    s.append(r, g);
  }
  return s;
}
const localStorageOku = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  localStorageYaz = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* gizli pencere */
    }
  };

/* ---- kabuk: sol menü, üst çubuk, sağda asistan ---- */
const YERLESIK = [
  ["agentlar", "Agent'lar", "robot"],
  ["akislar", "Akışlar", "akis"],
  ["kod", "Kod", "kod"],
  ["vitrin", "Vitrin", "vitrin"],
  ["mcp", "MCP", "fis"],
];
const kayitIkon = (k) =>
  k.tur === "akis" ? "akis" : k.tur === "asistan" ? "sihir" : agentBul(k.hedef)?.ikon || "robot";
/* Son çalışmadan devam: sohbet kendi ekranında, asistan konuşması sağ panelde açılır. */
async function kayitAc(k) {
  if (k.tur === "akis" || (k.tur === "sohbet" && !agentBul(k.hedef))) {
    location.hash = "#/gecmis/" + k.id;
    return;
  }
  try {
    const t = await iste("api/kayit/" + k.id);
    if (!t.mesajlar.length) {
      location.hash = "#/gecmis/" + k.id;
      return;
    }
    if (k.tur === "asistan") {
      if (asistan.calisiyor) return bildir("Asistan çalışıyor, bitince tekrar dene.");
      asistan.sifirla(t);
      return asistanAc(true);
    }
    durum.devam = t;
    const h = "#/agent/" + k.hedef;
    if (location.hash === h) ciz();
    else location.hash = h;
  } catch (e) {
    bildir(e.message);
  }
}
function menuCiz() {
  const b = durum.ben,
    ad = location.hash.split("/")[1] || "sayfa",
    id = location.hash.split("/")[2] || "ana",
    kokSayfa = { agent: "agentlar", akis: "akislar" }[ad] || ad,
    koyu = b.arayuz.tema.mod === "koyu";
  const link = (h, y, i, s) =>
      el("a", { href: h, title: y, "aria-current": s ? "page" : null }, ikon(i), el("span", y)),
    dar = kok.classList.contains("menu-dar");
  const sayfalar = b.arayuz.sayfalar.filter((s) => s.id !== "ana"),
    son = b.arayuz.gizli.includes("gecmis") ? [] : b.kayitlar.slice(0, 8),
    basilan = $(".menu-kaydir", menum)?.scrollTop || 0;
  const daralt = ikonDugme(
    dar ? "Menüyü aç" : "Menüyü daralt",
    "solpanel",
    () => {
      const d = kok.classList.toggle("menu-dar");
      tercih.yaz("menu-dar", d ? "1" : "0");
      menuCiz();
      $(".daralt", menum).focus();
    },
    "simge.daralt",
  );
  const hesap = el(
    "details.menu.hesap",
    el(
      "summary",
      { "aria-label": "Hesap menüsü", title: b.ad },
      el("span.avatar", b.ad[0].toLocaleUpperCase("tr")),
      el("span.hesap-ad", el("b", b.ad), el("small", b.rol === "egitmen" ? "Eğitmen" : "Katılımcı")),
      ikon("hesap"),
    ),
    el(
      ".menu-liste",
      dugme(
        koyu ? "Açık görünüm" : "Koyu görünüm",
        "",
        () => komut("tema_degistir", { mod: koyu ? "acik" : "koyu" }),
        koyu ? "gunes" : "ay",
      ),
      dugme("Çıkış yap", "", cikis, "cikis"),
    ),
  );
  menum.replaceChildren(
    el(".menu-ust", el("a.marka", { href: "#/sayfa/ana" }, "Agent Stüdyosu"), daralt),
    el(
      "nav.menu-kaydir",
      { "aria-label": "Menü" },
      el(
        ".menu-grup",
        link("#/sayfa/ana", "Yeni sohbet", "kalem", kokSayfa === "sayfa" && id === "ana"),
        YERLESIK.filter(([k]) => !b.arayuz.gizli.includes(k)).map(([k, y, i]) => link("#/" + k, y, i, kokSayfa === k)),
        b.rol === "egitmen" && link("#/sinif", "Sınıf", "sinif", kokSayfa === "sinif"),
      ),
      sayfalar.length > 0 &&
        el(
          ".menu-grup",
          el("h2", "Sayfalar"),
          sayfalar.map((s) => link("#/sayfa/" + s.id, s.ad, s.ikon, kokSayfa === "sayfa" && id === s.id)),
        ),
      son.length > 0 &&
        el(
          ".menu-grup.son",
          el("h2", "Son çalışmalar", el("a", { href: "#/gecmis" }, "Tümü")),
          son.map((k) =>
            el(
              "button" + (bilinenKayit && !bilinenKayit.has(k.id) ? ".gir" : ""),
              {
                type: "button",
                title: `${k.baslik}\n${k.ad}`,
                onclick: () => {
                  menum.classList.remove("acik");
                  kayitAc(k);
                },
              },
              ikon(kayitIkon(k)),
              el("span", k.baslik || k.ad),
            ),
          ),
        ),
    ),
    hesap,
  );
  $(".menu-kaydir", menum).scrollTop = basilan;
  bilinenKayit = new Set([...(bilinenKayit || []), ...son.map((k) => k.id)]);
  const alt = (y, i, f) => el("button", { type: "button", onclick: f }, ikon(i), el("span", y));
  $(".alt-menu").replaceChildren(
    link("#/sayfa/ana", "Ana sayfa", "ev", kokSayfa === "sayfa" && id === "ana"),
    link("#/agentlar", "Agent'lar", "robot", kokSayfa === "agentlar"),
    link("#/akislar", "Akışlar", "akis", kokSayfa === "akislar"),
    alt("Asistan", "sihir", () => yan.degistir("asistan")),
    alt("Menü", "liste", (e) => {
      e.stopPropagation();
      const a = !menum.classList.contains("acik");
      if (a) asistanAc(false);
      menum.classList.toggle("acik", a);
    }),
  );
}
async function cikis() {
  asistan?.durdur();
  sohbetleriSil();
  kodlariSil();
  onbellekSil();
  await iste("api/cikis", { method: "POST", govde: {} }).catch(() => {});
  durum.ben = null;
  girisEkrani();
}

function agentaYaz(id, metin, baslik) {
  location.hash = "#/agent/" + id;
  ciz();
  if (!agentaYolla(id, metin, baslik)) bildir("Bu agent şu an çalışıyor, bitince tekrar gönder.");
}
function gorunumKur() {
  const [, ad = "sayfa", id] = location.hash.split("/"),
    devam = durum.devam;
  durum.devam = null;
  if (ad === "agentlar") return agentListesi(asistanaYaz);
  if (ad === "agent") return agentSayfasi(id, devam);
  if (ad === "akislar") return akisListesi(asistanaYaz);
  if (ad === "akis") return akisSayfasi(id);
  if (ad === "kod") {
    const yer = kodYeri(id, location.hash.split("/")[3]);
    return yer[0] === "dongu" ? donguSayfasi() : kodSayfasi(...yer);
  }
  if (ad === "gecmis") return gecmis(id);
  if (ad === "vitrin") return vitrin();
  if (ad === "mcp") return mcpSayfasi();
  if (ad === "sinif" && durum.ben.rol === "egitmen") return sinif();
  return sayfaCiz(id, agentaYaz);
}
/* Üst çubuk: solda ekranın adı, sağda ekranın düğmeleri ve her zaman aynı yerde duran Asistan düğmesi. */
function cubukCiz(gecis) {
  const g = acikGorunum,
    a = dugme("Asistan", "ikincil", () => yan.degistir("asistan"), "sihir");
  a.classList.add("asistan-dugme");
  cubuk.replaceChildren(el(".cubuk-sol", g.sol), el(".cubuk-sag", g.eylem, a));
  for (const b of cubuk.querySelectorAll(".cubuk-sag button:not([aria-label])")) {
    b.title = b.textContent;
    b.setAttribute("aria-label", b.textContent);
  }
  cubuk.classList.toggle("bos-cubuk", !g.sol && !g.eylem);
  if (gecis) {
    cubuk.classList.remove("gecis");
    void cubuk.offsetWidth;
    cubuk.classList.add("gecis");
  }
}
let sonHash;
function ciz(hedef) {
  if (!durum.ben) return;
  // Kod sayfasındayken asistanın kurduğu ya da değiştirdiği agent yine kod olarak açılır.
  const kodda = location.hash.startsWith("#/kod"),
    kodYolu = kodda ? "#/kod" : "#";
  if (hedef) {
    const [t, a] = hedef.split(":"),
      h = {
        sayfa: "#/sayfa/" + a,
        panel: "#/sayfa/" + a,
        agent: `${kodYolu}/agent/` + a,
        akis: `${kodYolu}/akis/` + a,
        agentlar: "#/agentlar",
        akislar: "#/akislar",
      }[t];
    if (h && h !== location.hash) history.pushState(null, "", h);
  }
  const ayni = sonHash === location.hash,
    ust = icerik.scrollTop;
  sonHash = location.hash;
  menum.classList.remove("acik");
  menuCiz();
  if (acikGorunum?.birak && !ayni) acikGorunum.birak();
  if (ayni && acikGorunum?.tazele?.()) return;
  if (ayni && acikGorunum?.mesgul?.()) return; // çalışan akışın tuvali yarıda silinmez
  acikGorunum = gorunumKur();
  sonHash = location.hash; // "#/kod" gibi kısa adresler burada tam adrese döner
  icerik.replaceChildren(acikGorunum);
  cubukCiz(!ayni);
  icerik.scrollTop = ayni ? ust : 0;
  // Başka ekrana geçince o ekrana ait içerik kapanır ve panel önceki haline döner; panel kendiliğinden başka bir şey göstermez.
  if (!ayni) {
    acikGorunum.classList.add("gecis");
    if (gorunen !== "asistan" && !(acikGorunum.yan || []).some((x) => x.id === gorunen)) yan.kapat();
  }
  if (durum.kodAc && (acikGorunum.yan || []).some((x) => x.id === "kod")) yan.ac("kod");
  durum.kodAc = false;
  yanCiz();
  const ad = location.hash.split("/")[1],
    baslik = ($("h1", cubuk) || $("h1", icerik))?.textContent;
  document.title = ad && ad !== "sayfa" && baslik ? `${baslik} · Agent Stüdyosu` : "Agent Stüdyosu";
  if (hedef && !kodda) isaretle(hedef);
  if (!kodPenceresi && /^#\/(agent|akis)\//.test(location.hash))
    kanal?.postMessage({ kisi: durum.ben.ad, yer: location.hash.slice(2) });
}
/* Agent'ın değiştirdiği yer kısa süre işaretlenir. */
function isaretle(hedef) {
  const [t, , p] = hedef.split(":"),
    e =
      t === "panel"
        ? $(`[data-panel="${CSS.escape(p)}"]`, icerik)
        : t === "menu"
          ? menum
          : t === "tema"
            ? null
            : icerik.firstElementChild;
  if (!e) return;
  e.classList.remove("degisti");
  void e.offsetWidth;
  e.classList.add("degisti");
  if (t === "panel") e.scrollIntoView({ block: "nearest", behavior: "smooth" });
  setTimeout(() => e.classList.remove("degisti"), 2200);
}

/* ---- arayüz asistanı: araçlarını platformun MCP sunucusundan alan bir agent ---- */
let onceSor = localStorageOku("once-sor") === "1",
  mcpAraclari;
async function asistanCalistir(o) {
  mcpAraclari ||= (await mcp("tools/list", {}, o.iptal)).tools.filter((t) => t.name !== "arac_calistir"); // o araç kendi bilgisayarında kod yazanlar için
  const dis = asistanAraclari(mcpAraclari, { onceSor: () => onceSor, iptal: o.iptal, degisti: (s) => yenile(s.hedef) });
  return agentCalistir({
    ...o,
    agent: ASISTAN,
    dis: { ...dis, sistem: asistanMetni(durum.ben, location.hash || "#/sayfa/ana") },
  });
}
function asistanKur() {
  const sor = el("input", {
    type: "checkbox",
    checked: onceSor,
    onchange: (e) => {
      onceSor = e.target.checked;
      localStorageYaz("once-sor", onceSor ? "1" : "0");
    },
  });
  asistan = sohbetKutusu({
    tur: "asistan",
    hedef: "asistan",
    ad: "Arayüz asistanı",
    ipucu: "Ne değişsin?",
    calistir: asistanCalistir,
    oneriler: ASISTAN_ONERI,
    topla: false,
    bos: [el("p.bos-baslik", "Bu ekranı değiştirebilirim"), el("p", "Renk, sayfa, panel, agent ya da akış iste.")],
  });
  asistanEylem = [
    el(
      "details.menu",
      el("summary", { "aria-label": "Asistan seçenekleri", title: "Asistan seçenekleri" }, ikon("fazla")),
      el(".menu-liste", el("label.anahtar", sor, el("span", "Her değişiklikten önce sor"))),
    ),
    ikonDugme("Son değişikliği geri al", "geri", geriAl),
    ikonDugme("Yeni konuşma", "kalem", () => asistan.sifirla()),
  ];
  const tut = el(".tutamac", {
    role: "separator",
    "aria-orientation": "vertical",
    "aria-label": "Sağ panelin genişliği",
    tabindex: 0,
  });
  // Yalnızca kişinin seçtiği genişlik saklanır; dar pencerede geçici olarak küçülür, pencere açılınca geri gelir.
  let istenen = Number(tercih.al("panel-gen")) || 400;
  const uygula = () =>
    kok.style.setProperty(
      "--asistan-gen",
      Math.round(
        Math.min(
          Math.max(istenen, gorunen === "kod" ? 600 : 320),
          Math.max(320, Math.min(gorunen === "kod" ? 900 : 680, innerWidth * 0.5)),
        ),
      ) + "px",
    );
  const genislik = (g) => {
    istenen = Math.round(Math.min(Math.max(g, 320), gorunen === "kod" ? 900 : 680));
    tercih.yaz("panel-gen", istenen);
    uygula();
  };
  tut.onpointerdown = (e) => {
    tut.setPointerCapture(e.pointerId);
    kok.classList.add("surukleniyor");
    tut.onpointermove = (x) => genislik(innerWidth - x.clientX);
  };
  tut.onpointerup = tut.onpointercancel = () => {
    tut.onpointermove = null;
    kok.classList.remove("surukleniyor");
  };
  tut.onkeydown = (e) => {
    const y = { ArrowLeft: 24, ArrowRight: -24 }[e.key];
    if (y) {
      e.preventDefault();
      genislik(istenen + y);
    }
  };
  genislikUygula = uygula;
  uygula();
  if (panelOlcer) removeEventListener("resize", panelOlcer);
  addEventListener("resize", (panelOlcer = uygula));
  yanUst = el("header.yan-ust");
  yanGovde = el(".yan-govde");
  asistanYeri.replaceChildren(tut, el(".tutacak", { "aria-hidden": "true" }), el(".yan-ic", yanUst, yanGovde));
}
/* Sağ panel tek bir şey gösterir. Başlıkta sekme şeridi yok: asistanda "Arayüz asistanı", ekranın içeriğinde onun adı.
   Akış gibi iki içeriği olan ekranlarda ikisi arasında küçük bir seçici çıkar. */
const basmalar = (acik) => {
  for (const b of cubuk?.querySelectorAll("[data-sekme]") || [])
    b.setAttribute("aria-pressed", String(acik && b.dataset.sekme === gorunen));
  $(".asistan-dugme")?.setAttribute("aria-pressed", String(acik && gorunen === "asistan"));
};
function yanCiz() {
  if (!yanUst) return;
  const baglam = acikGorunum?.yan || [],
    acik = kok.classList.contains("asistan-acik"),
    s = gorunen === "asistan" ? null : baglam.find((x) => x.id === gorunen);
  if (!s) gorunen = "asistan";
  genislikUygula?.();
  if (!acik && yanGovde.firstChild) return basmalar(false); // kapanan panelin içi, kayarken değişmesin
  const id = s ? s.id : "asistan",
    govde = s ? s.govde : asistan.kok;
  const baslik = !s
    ? el("h2", "Arayüz asistanı")
    : baglam.length > 1
      ? el(
          ".segment",
          { role: "tablist", "aria-label": "Panelde ne görünsün" },
          baglam.map((x) =>
            el(
              "button",
              { type: "button", role: "tab", "aria-selected": String(x === s), onclick: () => yan.ac(x.id) },
              x.ad,
            ),
          ),
        )
      : el("h2", s.ad);
  yanUst.replaceChildren(
    baslik,
    ...(s ? s.eylem || [] : asistanEylem),
    ikonDugme(s ? "Kapat" : "Asistanı kapat", s ? "kapat" : "sagpanel", () => yan.kapat(), "simge.yalniz-pc"),
    ikonDugme("Kapat", "kapat", () => yan.kapat(true), "simge.yalniz-tel"),
  );
  if (yanGovde.firstChild !== govde) {
    const ust = yanGovde.dataset.sekme === id && yanGovde.querySelector(".kaydir")?.scrollTop;
    yanGovde.replaceChildren(govde);
    if (ust) govde.querySelector(".kaydir").scrollTop = ust;
  }
  if (yanGovde.dataset.sekme !== id) {
    yanGovde.dataset.sekme = id;
    yanGovde.classList.remove("gir");
    void yanGovde.offsetWidth;
    yanGovde.classList.add("gir");
  }
  kok.classList.toggle("yan-baglam", !!s);
  basmalar(acik);
}
Object.assign(yan, {
  ac(sekme = "asistan") {
    const acik = kok.classList.contains("asistan-acik");
    if (sekme === "asistan") {
      donus = null;
      tercih.yaz("asistan", "1");
    } else if (gorunen === "asistan" || !acik) donus = acik && gorunen === "asistan" ? "asistan" : null;
    gorunen = sekme;
    kok.classList.add("asistan-acik");
    yanCiz();
  },
  /* Ekranın içeriği kapanınca panel açılmadan önceki haline döner: asistan açıktıysa asistan, değilse kapalı. tam: her durumda kapat. */
  kapat(tam = false) {
    if (!tam && gorunen !== "asistan" && donus === "asistan" && kok.classList.contains("asistan-acik")) {
      donus = null;
      gorunen = "asistan";
      return yanCiz();
    }
    donus = null;
    kok.classList.remove("asistan-acik");
    if (asistanYeri.contains(document.activeElement)) document.activeElement.blur();
    if (gorunen === "asistan") tercih.yaz("asistan", "0");
    yanCiz();
  },
  degistir(sekme = "asistan") {
    yan.acik(sekme) ? yan.kapat() : yan.ac(sekme);
  },
  acik: (sekme) => kok.classList.contains("asistan-acik") && (!sekme || gorunen === sekme),
});
function asistanAc(acik, metin, yalnizYaz) {
  if (!acik) return yan.kapat(true);
  yan.ac("asistan");
  if (metin && !yalnizYaz) return void asistan.yolla(metin);
  if (metin) asistan.yaz(metin);
  else if (matchMedia("(pointer:fine)").matches) $("textarea", asistanYeri).focus({ preventScroll: true });
}
const asistanaYaz = (metin, yalnizYaz) => {
  if (asistan.calisiyor) {
    asistanAc(true);
    return bildir("Asistan çalışıyor, bitince tekrar dene.");
  }
  asistanAc(true, metin, yalnizYaz);
};
asistanBagla(asistanaYaz);

/* ---- canlı durum: duyuru, model ve dışarıdan yapılan değişiklikler ---- */
let kapatilan;
function seritCiz() {
  const c = durum.canli,
    l = [];
  if (c.duraklat) l.push(el(".serit.koyu", ikon("dur"), el("span", "Eğitmen modeli durdurdu, birazdan açılacak.")));
  else if (c.acik === false)
    l.push(
      el(
        ".serit.koyu",
        ikon("uyari"),
        el("span", "Workshop modeli kapalı. Agent'lar çalışmaz, yaptıklarını görebilirsin."),
      ),
    );
  if (c.duyuru && c.duyuru.id !== kapatilan)
    l.push(
      el(
        ".serit",
        ikon("megafon"),
        el("span", c.duyuru.metin),
        ikonDugme("Duyuruyu kapat", "kapat", () => {
          kapatilan = c.duyuru.id;
          seritCiz();
        }),
      ),
    );
  seridim.replaceChildren(...l);
}
async function yokla(sessiz) {
  if (!durum.ben || document.hidden) return;
  try {
    const d = await iste("api/durum"),
      once = JSON.stringify([durum.canli.duyuru, durum.canli.duraklat, durum.canli.acik]);
    durum.canli = d;
    if (JSON.stringify([d.duyuru, d.duraklat, d.acik]) !== once) seritCiz();
    if (durum.ben && d.surum > durum.ben.surum && !asistan.calisiyor) {
      const odak = document.activeElement;
      if (icerik.contains(odak) && /TEXTAREA|INPUT/.test(odak.tagName) && odak.value && !odak.closest(".kod-panel"))
        return;
      await yenile();
      const x = durum.ben.degisiklikler[0];
      if (x && sessiz !== true)
        bildir((x.kaynak === "mcp" ? "MCP istemcin değiştirdi. " : "Başka bir pencerede değişti. ") + x.ozet, [
          "Geri al",
          geriAl,
        ]);
    }
  } catch {
    /* bir sonraki yoklamada yeniden denenir */
  }
}

async function basla(ben) {
  durum.sozluk ||= await iste("api/sozluk");
  icerik = el("main.icerik", { tabindex: -1 });
  asistanYeri = el("aside.asistan", { "aria-label": "Arayüz asistanı" });
  seridim = el(".seritler", { role: "status" });
  menum = el("header.menu-kap");
  cubuk = el(".ust-cubuk");
  kok.className = "kabuk";
  kok.replaceChildren(
    menum,
    el(".orta", seridim, cubuk, icerik),
    asistanYeri,
    el("nav.alt-menu", { "aria-label": "Alt menü" }),
    el(".perde", {
      onclick: () => {
        asistanAc(false);
        menum.classList.remove("acik");
      },
    }),
  );
  cekKapat(asistanYeri, () => asistanAc(false));
  kok.classList.toggle("yalin", kodPenceresi);
  kok.classList.toggle("menu-dar", tercih.al("menu-dar") === "1");
  kok.classList.toggle(
    "asistan-acik",
    matchMedia("(min-width:1200px)").matches && tercih.al("asistan") === "1" && !kodPenceresi,
  );
  gorunen = "asistan";
  donus = null;
  bilinenKayit = null;
  if (!location.hash.startsWith("#/")) history.replaceState(null, "", location.pathname + "#/sayfa/ana");
  sonHash = null;
  asistanKur();
  benYaz(ben);
  yokla();
  scrollTo(0, 0); // telefonda giriş formu kaydırılmış olabilir
}
dinle("ben", (hedef) => ciz(hedef));
dinle("kayit", () => {
  menuCiz();
  if (location.hash === "#/gecmis") ciz();
});
dinle("durum", yokla);
dinle("oturum", () => {
  bildir("Oturumun kapandı. Yeniden giriş yap.");
  girisEkrani();
});
addEventListener("hashchange", () => ciz());
addEventListener("popstate", () => {
  if (sonHash !== location.hash) ciz();
});
document.addEventListener("visibilitychange", yokla);
setInterval(yokla, 4000);
setInterval(() => {
  if (location.hash.startsWith("#/kod") || yan.acik("kod")) yokla();
}, 1500);
dinle("degisti", () => kanal?.postMessage({ kisi: durum.ben?.ad, degisti: true }));
dinle("kosu", (o) => kanal?.postMessage({ kisi: durum.ben?.ad, kosu: o }));
if (kanal)
  kanal.onmessage = ({ data: m }) => {
    if (!durum.ben || m.kisi !== durum.ben.ad) return;
    if (m.degisti) yokla(true);
    if (m.kosu) yay("kosu-uzak", m.kosu);
    if (m.yer && kodPenceresi && location.hash !== "#/kod/" + m.yer) location.hash = "#/kod/" + m.yer;
  };
document.addEventListener("click", (e) => {
  for (const m of document.querySelectorAll("details.menu[open]")) if (!m.contains(e.target)) m.removeAttribute("open");
  if (menum?.classList.contains("acik") && !menum.contains(e.target)) menum.classList.remove("acik");
});

klavyeyiIzle(kok);
iste("api/ben").then(basla, (e) => {
  girisEkrani();
  if (e.durum !== 401) bildir(e.message);
});
