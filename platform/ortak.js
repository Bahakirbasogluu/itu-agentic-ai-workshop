/* Ortak parçalar: öğe kurma, ikon, sunucu istekleri, tema ve durum.
   Kullanıcıdan ya da modelden gelen her metin textContent ile yazılır; HTML olarak yorumlanmaz. */
import { ARAC_IKON, IKON_RENK, YOLLAR } from "./ikonlar.js";

/* Safari 17.4'ten eski tarayıcılarda yok; yoksa Agent'lar sayfası açılmıyordu. */
Map.groupBy ||= (l, f) => {
  const m = new Map();
  for (const x of l) {
    const k = f(x);
    m.has(k) ? m.get(k).push(x) : m.set(k, [x]);
  }
  return m;
};

/* Sağdaki tek panel. Varsayılan içeriği asistandır; açık ekranın içerikleri (agent ayarları, akışı çalıştır ve düzenle)
   yalnızca kişi düğmeye basınca gelir ve kapanınca panel önceki haline döner. uygulama.js doldurur. */
export const yan = { ac: (sekme) => {}, kapat: () => {}, degistir: (sekme) => {}, acik: (sekme) => false };

export const $ = (s, k = document) => k.querySelector(s);
/* el("button.ana", { onclick }, "Kaydet") */
export function el(tanim, ozellik, ...icerik) {
  const [etiket, ...sinif] = tanim.split("."),
    e = document.createElement(etiket || "div");
  if (sinif.length) e.className = sinif.join(" ");
  if (ozellik instanceof Node || typeof ozellik !== "object" || ozellik === null || Array.isArray(ozellik)) {
    icerik.unshift(ozellik);
    ozellik = null;
  }
  for (const [k, v] of Object.entries(ozellik || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...icerik.flat(Infinity).filter((x) => x != null && x !== false));
  return e;
}
export function ikon(ad, sinif = "") {
  const N = "http://www.w3.org/2000/svg",
    s = document.createElementNS(N, "svg");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 2,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    class: "ikon " + sinif,
  }))
    s.setAttribute(k, v);
  for (const [t, o] of YOLLAR[ad] || YOLLAR.yildiz) {
    const p = document.createElementNS(N, t);
    for (const [k, v] of Object.entries(o)) p.setAttribute(k, v);
    s.append(p);
  }
  return s;
}
export const dugme = (yazi, sinif, onclick, i) =>
  el("button" + (sinif ? "." + sinif : ""), { type: "button", onclick }, i && ikon(i), yazi && el("span", yazi));
export const ikonDugme = (ad, i, onclick, sinif = "simge") =>
  el("button." + sinif, { type: "button", onclick, "aria-label": ad, title: ad }, ikon(i));
/* Agent, akış adımı ve araç simgesi: simgenin renginde karo, üstünde beyaz simge. */
export function avatar(o, sinif = "") {
  const i = o?.ikon || "robot";
  return el("span.karo.renkli" + (sinif ? "." + sinif : ""), { "data-renk": IKON_RENK[i] || "mor" }, ikon(i));
}
export const aracAvatar = (ad, sinif) => avatar({ ikon: ARAC_IKON[ad] || "alet" }, sinif);
/* Sık kullanılmayan eylemler (paylaş, sil) üst çubukta yer kaplamasın. ogeler: [yazı, ikon, iş, tehlikeli mi] */
export const fazlaMenu = (ogeler, ad = "Diğer seçenekler") =>
  el(
    "details.menu.fazla",
    el("summary", { "aria-label": ad, title: ad }, ikon("fazla")),
    el(
      ".menu-liste",
      ogeler.filter(Boolean).map(([y, i, f, t]) =>
        el(
          "button" + (t ? ".tehlikeli" : ""),
          {
            type: "button",
            onclick: (e) => {
              e.currentTarget.closest("details").removeAttribute("open");
              f();
            },
          },
          ikon(i),
          el("span", y),
        ),
      ),
    ),
  );
export const iskelet = (n = 3, sinif = "") =>
  Array.from({ length: n }, () => el(".iskelet" + (sinif ? "." + sinif : ""), { "aria-hidden": "true" }));

/* ---- hareket ---- */
export const azHareket = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/* Sayfanın tamamını etkileyen değişiklikler (tema, ilk mesaj) ekran görüntüleri arasında yumuşak geçişle olur.
   Dönen söz değişiklik uygulanınca çözülür; bitince() animasyon bittiğinde çağrılır. */
export function gecisle(f, bitince) {
  if (!document.startViewTransition || azHareket() || document.hidden) {
    f();
    bitince?.();
    return Promise.resolve();
  }
  try {
    const v = document.startViewTransition(f);
    v.finished.finally(() => bitince?.()).catch(() => {});
    return v.updateCallbackDone.catch(() => {});
  } catch {
    f();
    bitince?.();
    return Promise.resolve();
  }
}
/* Öğeyi solup küçülerek kaldırır. */
export function cikar(e, sonra) {
  if (!e?.isConnected || azHareket() || !e.animate) {
    e?.remove();
    sonra?.();
    return;
  }
  const h = e.offsetHeight;
  e.style.overflow = "hidden";
  e.style.pointerEvents = "none";
  e.animate(
    [
      { opacity: 1, height: h + "px" },
      { opacity: 0, height: "0px", marginTop: "0px", marginBottom: "0px", paddingTop: "0px", paddingBottom: "0px" },
    ],
    { duration: 200, easing: "ease-in" },
  ).finished.then(
    () => {
      e.remove();
      sonra?.();
    },
    () => e.remove(),
  );
}
/* Açılır bölümler (details) yüksekliği kayarak açılıp kapanır. Menüler (details.menu) kendi animasyonunu kullanır. */
export function detayDegistir(d, ac = !d.open) {
  if (ac === d.open && !d.dataset.kapaniyor) return;
  if (azHareket() || !d.animate || !d.isConnected) {
    d.open = ac;
    return;
  }
  d.getAnimations().forEach((a) => a.cancel());
  delete d.dataset.kapaniyor;
  const bas = d.offsetHeight;
  if (ac) d.open = true;
  const ozet = d.querySelector(":scope > summary"),
    son = ac ? d.offsetHeight : (ozet?.offsetHeight || 0) + (d.offsetHeight - d.clientHeight);
  if (!ac) d.dataset.kapaniyor = "1";
  d.style.overflow = "hidden";
  const a = d.animate([{ height: bas + "px" }, { height: son + "px" }], {
    duration: Math.min(320, 160 + Math.abs(son - bas) / 4),
    easing: "cubic-bezier(.2,.7,.2,1)",
  });
  a.onfinish = () => {
    d.style.overflow = "";
    if (!ac) {
      d.open = false;
      delete d.dataset.kapaniyor;
    }
  };
  a.oncancel = () => {
    d.style.overflow = "";
  };
}
globalThis.document?.addEventListener("click", (e) => {
  const s = e.target.closest("summary"),
    d = s?.parentElement;
  if (
    !s ||
    !(d instanceof HTMLDetailsElement) ||
    d.matches(".menu") ||
    e.target.closest("a,button:not(summary),input,select,textarea")
  )
    return;
  e.preventDefault();
  detayDegistir(d, !(d.open && !d.dataset.kapaniyor));
});
export const alan = (etiket, girdi, not) => el("label.alan", el("span", etiket), not && el("small", not), girdi);
/* Tarayıcıda hatırlanan küçük tercihler: açık panel, panel genişliği gibi. */
export const tercih = {
  al: (k, v = null) => {
    try {
      return localStorage.getItem("studyo-" + k) ?? v;
    } catch {
      return v;
    }
  },
  yaz: (k, v) => {
    try {
      localStorage.setItem("studyo-" + k, v);
    } catch {
      /* gizli pencere */
    }
  },
};
export const zaman = (t) => {
  const s = Math.round((Date.now() - t) / 1000);
  return s < 60
    ? "az önce"
    : s < 3600
      ? `${Math.floor(s / 60)} dk önce`
      : new Date(t).toLocaleString(
          "tr-TR",
          s < 86400
            ? { hour: "2-digit", minute: "2-digit" }
            : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
        );
};
/* Son çalışmalar listesinde görünen ad: mailde konu satırı, yoksa metnin başı. */
export const baslikBul = (m) => (/^Konu:\s*(.+)$/m.exec(m)?.[1] || m).replace(/\s+/g, " ").trim().slice(0, 110);
export const yeniKimlik = () =>
  "k_" +
  [...crypto.getRandomValues(new Uint8Array(9))]
    .map((b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 16);
export const doldur = (sablon, deger) =>
  String(sablon || "").replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (t, ad) => {
    const k = ad.toLocaleLowerCase("tr");
    return k in deger ? String(deger[k] ?? "") : t;
  });

/* ---- bildirim ve pencere ---- */
let bildirimSaati;
export function bildir(metin, eylem) {
  const b = $("#bildirim");
  b.replaceChildren(
    el("span", metin),
    eylem
      ? dugme(eylem[0], "", () => {
          b.classList.remove("acik");
          eylem[1]();
        })
      : "",
  );
  b.classList.add("acik");
  clearTimeout(bildirimSaati);
  bildirimSaati = setTimeout(() => b.classList.remove("acik"), eylem ? 7000 : 3200);
}
export function pencere(baslik, govde, dugmeler = []) {
  return new Promise((coz) => {
    const d = el("dialog.pencere", { "aria-label": baslik, autofocus: true, tabindex: -1 });
    const kapat = (v) => {
      coz(v);
      if (d.classList.contains("kapaniyor")) return;
      d.classList.add("kapaniyor");
      setTimeout(
        () => {
          d.close();
          d.remove();
        },
        azHareket() ? 0 : 160,
      );
    };
    d.append(
      el(
        "header",
        el("h2", baslik),
        ikonDugme("Kapat", "kapat", () => kapat(null)),
      ),
      el(".pencere-govde", govde),
    );
    if (dugmeler.length)
      d.append(
        el(
          "footer",
          dugmeler.map(([y, s, al]) =>
            dugme(y, s, async () => {
              const v = al ? await al() : true;
              if (v !== undefined) kapat(v);
            }),
          ),
        ),
      );
    d.addEventListener("cancel", (e) => {
      e.preventDefault();
      kapat(null);
    });
    document.body.append(d);
    d.showModal();
  });
}
export const eminMisin = (baslik, metin, evet = "Sil") =>
  pencere(baslik, el("p", metin), [
    [evet, "tehlike"],
    ["Vazgeç", "ikincil", () => null],
  ]);

/* ---- sunucu ---- */
export class SunucuHatasi extends Error {
  constructor(m, durum, bekle) {
    super(m);
    this.durum = durum;
    this.bekle = bekle;
  }
}
export async function iste(yol, { method = "GET", govde, iptal, baslik } = {}) {
  let c;
  try {
    c = await fetch(yol, {
      method,
      signal: iptal,
      cache: "no-store",
      headers: { ...(govde !== undefined ? { "content-type": "application/json" } : {}), ...baslik },
      body: govde !== undefined ? JSON.stringify(govde) : undefined,
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new SunucuHatasi("Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.", 0);
  }
  const j = await c.json().catch(() => ({}));
  if (c.ok) return j;
  if (c.status === 401 && durum.ben && !/giris|kayit-ol/.test(yol)) {
    durum.ben = null;
    yay("oturum");
  }
  throw new SunucuHatasi(
    j.error?.message || "Beklenmeyen bir hata oldu.",
    c.status,
    Number(c.headers.get("retry-after")) || undefined,
  );
}

/* ---- durum ---- */
export const durum = { ben: null, sozluk: null, canli: {}, sayfa: "ana" };
const dinleyen = {};
export const dinle = (ad, f) => (dinleyen[ad] ||= new Set()).add(f);
export const yay = (ad, v) => dinleyen[ad]?.forEach((f) => f(v));
export const agentBul = (id) => durum.ben?.agentlar.find((a) => a.id === id);
export const akisBul = (id) => durum.ben?.akislar.find((a) => a.id === id);
let sonTema = "";
export function benYaz(ben, hedef) {
  durum.ben = ben;
  const t = JSON.stringify(ben.arayuz.tema),
    degisti = sonTema && t !== sonTema;
  sonTema = t;
  const uygula = () => {
    temaUygula(ben.arayuz.tema);
    yay("ben", hedef);
  };
  if (degisti) gecisle(uygula);
  else uygula();
}
export const yenile = async (hedef) => benYaz(await iste("api/ben"), hedef);
/* Arayüzdeki düğmeler de agent'ların kullandığı komutları kullanır. */
export async function komut(ad, arg, sessiz) {
  try {
    const r = await iste("api/komut", { method: "POST", govde: { ad, arg } });
    if (!sessiz) benYaz(r.ben, r.hedef);
    else {
      durum.ben = r.ben;
      yay("sessiz");
    }
    yay("degisti");
    return r;
  } catch (e) {
    bildir(e.message);
    return null;
  }
}
export const geriAl = async () => {
  const r = await komut("geri_al", {});
  if (r) bildir(r.ozet);
};
export async function kayitYaz(k) {
  let g = { ...k }; // uzun çalışmalarda önce model geçmişinin başı, sonra araç sonuçları kısaltılır
  while (JSON.stringify(g).length > 110_000 && g.mesajlar?.length) {
    const i = g.mesajlar.findIndex((m, n) => n > 0 && m.role === "user");
    g = { ...g, mesajlar: i < 0 ? [] : g.mesajlar.slice(i) };
  }
  if (JSON.stringify(g).length > 110_000) g.ogeler = g.ogeler.slice(-40);
  try {
    const r = await iste("api/kayit/" + k.id, { method: "PUT", govde: g });
    const { ogeler, mesajlar, isaretler, ...o } = g,
      l = durum.ben.kayitlar.filter((x) => x.id !== k.id);
    durum.ben.kayitlar = [{ ...o, zaman: Date.now() }, ...l].slice(0, 40);
    durum.ben.ilerleme = r.ilerleme;
    yay("kayit");
  } catch (e) {
    console.warn("Kayıt yazılamadı:", e.message);
  }
}

/* ---- tema ---- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (r) => "#" + r.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
export const karis = (a, b, o) => hex(rgb(a).map((x, i) => x * (1 - o) + rgb(b)[i] * o));
const isik = (h) =>
  rgb(h)
    .map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    })
    .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
export const kontrast = (a, b) => {
  const [x, y] = [isik(a), isik(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const okunur = (on, arka, hedef, oran) => {
  let r = on;
  for (let i = 1; i <= 20 && kontrast(r, arka) < oran; i++) r = karis(on, hedef, i / 20);
  return r;
};
const YAZI = {
  afis: ["Archivo", "Archivo:wdth,wght@75..100,400..900"],
  serif: ["Source Serif 4", "Source+Serif+4:wght@400..900"],
  yuvarlak: ["Nunito", "Nunito:wght@400..900"],
  daktilo: ["IBM Plex Mono", "IBM+Plex+Mono:wght@400;500;700"],
};
export function temaUygula(t) {
  const zemin = t.zemin || (t.mod === "koyu" ? "#1c1b1f" : "#ffffff"),
    koyu = kontrast(zemin, "#ffffff") > kontrast(zemin, "#000000");
  const yazi = koyu ? "#f3f1f6" : "#17161a",
    yuzey = koyu ? karis(zemin, "#ffffff", 0.07) : karis(zemin, "#ffffff", 0.9),
    siyah = kontrast(t.vurgu, "#000000") >= kontrast(t.vurgu, "#ffffff");
  const d = {
    zemin,
    yazi,
    yuzey,
    yan: koyu ? karis(zemin, "#000000", 0.22) : karis(zemin, yazi, 0.035),
    dolgu: karis(zemin, yazi, koyu ? 0.12 : 0.06),
    cizgi: karis(zemin, yazi, koyu ? 0.17 : 0.12),
    soluk: okunur(karis(zemin, yazi, 0.6), karis(zemin, yazi, 0.06), yazi, 4.6),
    vurgu: t.vurgu,
    "vurgu-yazi": siyah ? "#000000" : "#ffffff",
    "vurgu-acik": karis(yuzey, t.vurgu, koyu ? 0.22 : 0.2),
    "vurgu-metin": okunur(t.vurgu, yuzey, yazi, 4.6),
    yesil: koyu ? "#8bd6a2" : "#1b7442",
    kirmizi: koyu ? "#ff9d8c" : "#b3321b",
    mor: koyu ? "#c5b8f5" : "#5c48b8",
    kose: { keskin: "0px", yumusak: "12px", yuvarlak: "22px" }[t.kose],
    "kose-kucuk": { keskin: "0px", yumusak: "8px", yuvarlak: "14px" }[t.kose],
    bosluk: t.yogunluk === "sik" ? "12px" : "20px",
    "yazi-ailesi": `"${YAZI[t.yazi_tipi][0]}", "Helvetica Neue", Arial, sans-serif`,
  };
  const k = document.documentElement;
  for (const [a, v] of Object.entries(d)) k.style.setProperty("--" + a, v);
  k.style.fontSize = t.yazi_boyu + "px";
  k.style.colorScheme = koyu ? "dark" : "light";
  $("meta[name=theme-color]")?.setAttribute("content", d.yan);
  Object.assign(k.dataset, { desen: t.desen, menu: t.menu_yeri, yazi: t.yazi_tipi });
  if (!$(`link[data-yazi=${t.yazi_tipi}]`))
    document.head.append(
      el("link", {
        rel: "stylesheet",
        "data-yazi": t.yazi_tipi,
        href: `https://fonts.googleapis.com/css2?family=${YAZI[t.yazi_tipi][1]}&display=swap`,
      }),
    );
}

/* ---- telefon ---- */
export const telefon = () => matchMedia("(max-width:900px)").matches;
/* Alttan açılan paneli aşağı çekerek kapatır. Liste en üstteyken listenin üzerinden de çekilebilir. */
export function cekKapat(yuzey, kapat) {
  let y0,
    x0,
    t0,
    dy = 0,
    uygun = false,
    aktif = false;
  const sal = (y, sonra) => {
    yuzey.style.transition = "transform .2s ease-out";
    yuzey.style.transform = y;
    setTimeout(() => {
      yuzey.style.transition = yuzey.style.transform = "";
      sonra?.();
    }, 200);
  };
  yuzey.addEventListener(
    "touchstart",
    (e) => {
      const h = e.target,
        l = h.closest(".kaydir");
      dy = 0;
      aktif = false;
      uygun =
        telefon() &&
        e.touches.length === 1 &&
        !h.closest("textarea,input:not([type=checkbox]),select") &&
        (!l || l.scrollTop <= 0);
      ({ clientX: x0, clientY: y0 } = e.touches[0]);
      t0 = e.timeStamp;
    },
    { passive: true },
  );
  yuzey.addEventListener(
    "touchmove",
    (e) => {
      if (!uygun) return;
      dy = e.touches[0].clientY - y0;
      const dx = Math.abs(e.touches[0].clientX - x0);
      if (!aktif) {
        if (dy < -3 || dx > Math.abs(dy)) {
          uygun = false;
          return;
        }
        if (dy < 3) return;
        aktif = true;
        yuzey.style.transition = "none";
      }
      if (e.cancelable) e.preventDefault();
      yuzey.style.transform = `translateY(${Math.max(0, dy)}px)`;
    },
    { passive: false },
  );
  const bitir = (e) => {
    if (!aktif) return;
    aktif = uygun = false;
    const hiz = dy / Math.max(1, e.timeStamp - t0);
    dy > yuzey.offsetHeight * 0.28 || (hiz > 0.5 && dy > 40) ? sal("translateY(100%)", kapat) : sal("translateY(0)");
  };
  yuzey.addEventListener("touchend", bitir);
  yuzey.addEventListener("touchcancel", bitir);
}
/* Klavye açılınca ekran klavyenin üstünde kalan alana sığar; yazı kutusu klavyenin arkasında kalmaz.
   Giriş ekranı sıradan, uzun bir sayfadır: orada kaydırmaya karışılmaz, telefon dokunulan alanı kendisi klavyenin üstüne getirir. */
export function klavyeyiIzle(kok) {
  const v = window.visualViewport;
  if (!v) return;
  let en = 0;
  const alanda = () => /TEXTAREA|INPUT/.test(document.activeElement?.tagName || "");
  const goster = () => {
    const o = document.activeElement,
      l = o.closest(".yaz-kutu") && o.closest(".sohbet")?.querySelector(".kaydir");
    if (l) l.scrollTop = l.scrollHeight;
    else if (!o.closest(".yaz-kutu")) o.scrollIntoView({ block: "center" });
  };
  const bak = () => {
    en = Math.max(en, v.height);
    const acik = telefon() && kok.classList.contains("kabuk") && en - v.height > 140 && alanda();
    kok.classList.toggle("klavye", acik);
    kok.style.setProperty("--yuk", acik ? v.height + "px" : "");
    if (!acik) return;
    scrollTo(0, 0);
    goster();
  };
  v.addEventListener("resize", bak);
  v.addEventListener("scroll", () => {
    if (kok.classList.contains("klavye")) scrollTo(0, 0);
  });
  // klavye açıkken başka alana geçince boy değişmez, resize gelmez
  kok.addEventListener("focusin", () =>
    requestAnimationFrame(() => {
      if (kok.classList.contains("klavye") && alanda()) goster();
    }),
  );
  addEventListener("orientationchange", () => {
    en = 0;
  });
}
