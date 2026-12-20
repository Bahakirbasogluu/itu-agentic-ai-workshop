/* Workshop sunucusu: Agent Stüdyosu'nu sunar, hesapları ve kişisel kayıtları tutar,
   MCP uç noktasını açar ve model isteklerini Foundry'ye iletir.
   Foundry anahtarı yalnızca bu sunucudadır; katılımcı hesabıyla (ya da oda koduyla) kullanır.
   Bağımlılık yok: node kopru/server.mjs */
import http from "node:http";
import https from "node:https";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { depoAc, esit, parolaDogru, parolaKur, rastgele } from "./depo.mjs";
import {
  IKONLAR,
  KUTUPHANE,
  KomutHatasi,
  ARACLAR,
  komutCalistir,
  paketAc,
  paketle,
  uyarla,
  yeniAlan,
} from "./komutlar.mjs";
import { mcpIstegi } from "./mcp.mjs";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DOSYALAR = new Set([
  "index.html",
  "platform/favicon.svg",
  "agent.js",
  "vakalar.js",
  "platform/stil.css",
  "platform/uygulama.js",
  "platform/ortak.js",
  "platform/ikonlar.js",
  "platform/motor.js",
  "platform/asistan.js",
  "platform/sohbet.js",
  "platform/paneller.js",
  "platform/agentlar.js",
  "platform/akislar.js",
  "platform/sinif.js",
  "basit/index.html",
  "basit/app.js",
  "basit/style.css",
  "platform/kod.js",
  "platform/kod-uret.js",
  "platform/dongu.js",
  ...["dongu", "agent_python", "agent_langchain", "agent_mcp", "agent_a2a", "akis_python", "akis_langgraph"].map(
    (x) => `kod/${x}.py`,
  ),
]);
const TUR = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".py": "text/plain; charset=utf-8",
};
const MAKS_GOVDE = 300_000,
  MAKS_KAYIT = 120_000,
  KAYIT_SAYISI = 40;
const BASLIK = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy":
    "default-src 'none'; script-src 'self'; connect-src 'self' https://generativelanguage.googleapis.com; img-src 'self' data:; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export function ayarOku(env) {
  const gerekli = ["FOUNDRY_ADRES", "FOUNDRY_ANAHTAR", "FOUNDRY_MODEL", "ODA_KODU", "BITIS"];
  const eksik = gerekli.filter((k) => !env[k]);
  if (eksik.length) throw new Error("Eksik ayar: " + eksik.join(", "));
  const bitis = Date.parse(env.BITIS);
  if (Number.isNaN(bitis)) throw new Error("BITIS okunamadı. Örnek: 2026-12-24T21:00:00+03:00");
  if (!/^[A-Za-z0-9-]{6,40}$/.test(env.ODA_KODU))
    throw new Error("ODA_KODU 6-40 karakter olmalı; yalnızca İngilizce harf, rakam ve tire.");
  if (
    env.EGITMEN_KODU &&
    (env.EGITMEN_KODU.length < 10 || env.EGITMEN_KODU.toUpperCase() === env.ODA_KODU.toUpperCase())
  )
    throw new Error("EGITMEN_KODU en az 10 karakter olmalı ve oda kodundan farklı olmalı.");
  const sayi = (ad, v) => {
    const n = env[ad] === undefined ? v : Number(env[ad]);
    if (!Number.isInteger(n) || n < 1) throw new Error(ad + " pozitif tam sayı olmalı.");
    return n;
  };
  return {
    adres: env.FOUNDRY_ADRES.replace(/\/+$/, "").replace(/\/openai\/v1$/, "") + "/openai/v1/chat/completions",
    anahtar: env.FOUNDRY_ANAHTAR,
    model: env.FOUNDRY_MODEL,
    kod: env.ODA_KODU,
    bitis,
    toplam: sayi("TOPLAM_ISTEK", 6000),
    dakika: sayi("DAKIKA_ISTEK", 1400),
    token: sayi("CEVAP_TOKEN", 3000),
    kisi: sayi("KISI_ISTEK", 400),
    hesap: sayi("HESAP_SINIRI", 150),
    egitmenKodu: env.EGITMEN_KODU || null,
    klasor: env.KAYIT_KLASORU || null,
  };
}

/* Neden fetch değil: Node 26'nın fetch'i aynı adrese giden istekleri tek HTTP/2 bağlantısında sıraya koyuyor,
   salon kalabalıkken herkes birbirini bekliyor. Burada eşzamanlı her istek kendi bağlantısını kullanır. */
const BAGLANTI = { keepAlive: true, maxSockets: 256 };
const YOL = { "http:": [http, new http.Agent(BAGLANTI)], "https:": [https, new https.Agent(BAGLANTI)] };
function modeleGonder(adres, { headers, body, signal }, ikinci = false) {
  const [modul, agent] = YOL[new URL(adres).protocol];
  return new Promise((tamam, olmadi) => {
    const r = modul.request(
      adres,
      { method: "POST", agent, signal, headers: { ...headers, "content-length": Buffer.byteLength(body) } },
      (c) => {
        const parcalar = [];
        c.on("data", (p) => parcalar.push(p));
        c.on("error", olmadi);
        c.on("end", () =>
          tamam({
            durum: c.statusCode,
            bekle: c.headers["retry-after"],
            metin: Buffer.concat(parcalar).toString("utf8"),
          }),
        );
      },
    );
    // Boşta beklerken karşı tarafın kapattığı bağlantıya denk gelirse bir kez yeniden dener.
    r.on("error", (e) =>
      r.reusedSocket && e.code === "ECONNRESET" && !ikinci
        ? tamam(modeleGonder(adres, { headers, body, signal }, true))
        : olmadi(e),
    );
    r.end(body);
  });
}

const cerezOku = (req) => /(?:^|;\s*)oturum=([\w-]{20,60})/.exec(req.headers.cookie || "")?.[1];
const AD = /^[\p{L}\d][\p{L}\d_.-]{2,23}$/u;

export async function sunucuKur(ayar, { simdi = Date.now } = {}) {
  const depo = await depoAc(ayar.klasor),
    ortak = depo.ortak,
    denemeler = new Map();
  let pencere = [];
  for (const k of depo.kisiler.values()) uyarla(k);
  const kodDogru = (b) =>
    esit(
      String(b || "")
        .replace(/^Bearer\s+/i, "")
        .trim()
        .toUpperCase(),
      ayar.kod.toUpperCase(),
    );
  const acik = () => simdi() <= ayar.bitis && ortak.kullanilan < ayar.toplam;

  const cevap = (res, durum, govde, ek = {}) => {
    res.writeHead(durum, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...ek,
    });
    res.end(govde === undefined ? undefined : JSON.stringify(govde));
  };
  const hata = (res, durum, mesaj, ek) => cevap(res, durum, { error: { message: mesaj } }, ek);

  async function govdeOku(req) {
    const parcalar = [];
    let boy = 0;
    for await (const p of req) {
      boy += p.length;
      if (boy > MAKS_GOVDE) return null;
      parcalar.push(p);
    }
    return Buffer.concat(parcalar).toString("utf8");
  }
  async function jsonOku(req, res) {
    const ham = await govdeOku(req);
    if (ham === null) {
      hata(res, 413, "İstek çok uzun.", { connection: "close" });
      return;
    }
    try {
      const j = JSON.parse(ham || "{}");
      if (j && typeof j === "object") return j;
    } catch {
      /* aşağıda */
    }
    hata(res, 400, "İstek okunamadı.");
  }
  /* Çerezle gelen yazma isteği yalnızca kendi sayfamızdan kabul edilir. */
  const kendiSayfam = (req) => {
    const o = req.headers.origin;
    if (!o) return true;
    try {
      return new URL(o).host === req.headers.host;
    } catch {
      return false;
    }
  };

  /* ---- model ---- */
  async function sohbet(req, res, kisi) {
    // Kendi bilgisayarındaki kod, kişisel MCP anahtarıyla da modeli kullanabilir; istek o kişinin sayacına yazılır.
    const b = /^Bearer\s+(itu_\S+)$/i.exec(req.headers.authorization || "")?.[1];
    kisi ||= b && depo.anahtardan(b);
    if (!kisi && !kodDogru(req.headers.authorization))
      return hata(res, 401, b ? "MCP adresi geçersiz. Stüdyodan yenisini oluştur." : "Oda kodu yanlış.");
    const t = simdi();
    if (t > ayar.bitis) return hata(res, 403, "Workshop modeli kapandı.");
    const g = await jsonOku(req, res);
    if (!g) return;
    if (!Array.isArray(g.messages) || !g.messages.length || g.messages.length > 120)
      return hata(res, 400, "Mesaj listesi geçersiz.");
    if (ortak.duraklat && kisi?.rol !== "egitmen") return hata(res, 423, "Eğitmen modeli kısa süreliğine durdurdu.");
    if (ortak.kullanilan >= ayar.toplam) return hata(res, 403, "Workshop için ayrılan istek sayısı doldu.");
    if (kisi && kisi.rol !== "egitmen" && kisi.istek >= ayar.kisi)
      return hata(res, 403, "Hesabına ayrılan istek sayısı doldu.");
    pencere = pencere.filter((x) => t - x < 60_000);
    if (pencere.length >= ayar.dakika)
      return hata(res, 429, "Model yoğun.", {
        "retry-after": String(Math.max(1, Math.ceil((60_000 - (t - pencere[0])) / 1000))),
      });
    pencere.push(t);
    ortak.kullanilan++;
    depo.ortagiKaydet();
    if (kisi) {
      kisi.istek++;
      kisi.son = t;
      depo.kaydet(kisi, 5000);
    }

    // Yalnızca gereken alanlar iletilir: model ve cevap uzunluğu istemciden seçilemez.
    const giden = { model: ayar.model, messages: g.messages, max_completion_tokens: ayar.token };
    if (Array.isArray(g.tools) && g.tools.length) giden.tools = g.tools.slice(0, 32);
    let y;
    try {
      y = await modeleGonder(ayar.adres, {
        headers: { "content-type": "application/json", "api-key": ayar.anahtar },
        body: JSON.stringify(giden),
        signal: AbortSignal.timeout(90_000),
      });
    } catch {
      return hata(res, 504, "Model zamanında cevap vermedi.");
    }
    if (y.durum === 429) return hata(res, 429, "Model yoğun.", { "retry-after": y.bekle || "15" });
    if (y.durum === 400 && y.metin.includes('"content_filter"'))
      return hata(res, 422, "Güvenlik filtresi bu isteği durdurdu.");
    if (y.durum !== 200) {
      console.error("Foundry hatası", y.durum, y.metin.slice(0, 500));
      return hata(
        res,
        y.durum === 400 ? 400 : 502,
        y.durum === 400 ? "Model bu isteği kabul etmedi." : "Modele ulaşılamadı.",
      );
    }
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(y.metin);
  }

  /* ---- hesap ---- */
  const cerez = (req, t, sure = 60 * 60 * 24 * 7) => ({
    "set-cookie": `oturum=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sure}${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`,
  });
  const gorunen = (k) => ({
    ad: k.ad,
    rol: k.rol,
    surum: k.surum,
    arayuz: k.arayuz,
    agentlar: k.agentlar,
    akislar: k.akislar,
    kayitlar: k.kayitlar.map(({ ogeler, mesajlar, ...x }) => x),
    ilerleme: k.ilerleme,
    degisiklikler: k.degisiklikler,
    istek: k.istek,
    istekSiniri: ayar.kisi,
    mcpVar: !!k.mcpOzet,
  });
  async function kayitOl(req, res) {
    const g = await jsonOku(req, res);
    if (!g) return;
    if (simdi() > ayar.bitis) return hata(res, 403, "Workshop bitti, yeni hesap açılamıyor.");
    const egitmen = !!ayar.egitmenKodu && esit(String(g.kod || "").trim(), ayar.egitmenKodu);
    if (!egitmen && !kodDogru(g.kod))
      return hata(res, 403, "Oda kodu yanlış. Ekrandaki kodu yaz ya da karekodu yeniden okut.");
    const ad = String(g.ad || "")
        .trim()
        .normalize("NFC"),
      parola = String(g.parola || "");
    if (!AD.test(ad))
      return hata(
        res,
        400,
        "Kullanıcı adı 3-24 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanılabilir.",
      );
    if (parola.length < 8 || parola.length > 128) return hata(res, 400, "Şifre en az 8 karakter olmalı.");
    if (depo.kisiler.size >= ayar.hesap) return hata(res, 403, "Hesap sınırı doldu. Eğitmene haber ver.");
    const sifre = await parolaKur(parola);
    if (depo.bul(ad)) return hata(res, 409, "Bu kullanıcı adı alınmış. Başka bir ad seç ya da giriş yap.");
    const k = depo.ekle({
      ad,
      rol: egitmen ? "egitmen" : "katilimci",
      sifre,
      acilis: simdi(),
      son: simdi(),
      oturumlar: [],
      mcpOzet: null,
      surum: 1,
      istek: 0,
      ilerleme: {},
      degisiklikler: [],
      kayitlar: [],
      ...yeniAlan(ad),
    });
    cevap(res, 201, gorunen(k), cerez(req, depo.oturumAc(k)));
  }
  async function girisYap(req, res) {
    const g = await jsonOku(req, res);
    if (!g) return;
    const ad = String(g.ad || "")
        .trim()
        .normalize("NFC")
        .toLocaleLowerCase("tr")
        .slice(0, 40),
      t = simdi();
    const d = (denemeler.get(ad) || []).filter((x) => t - x < 300_000);
    if (d.length >= 8)
      return hata(
        res,
        429,
        "Çok fazla yanlış deneme oldu. Beş dakika sonra tekrar dene ya da eğitmenden yeni şifre iste.",
      );
    const k = depo.bul(ad);
    if (!k || !(await parolaDogru(k.sifre, String(g.parola || "").slice(0, 128)))) {
      d.push(t);
      denemeler.set(ad, d);
      if (denemeler.size > 5000) denemeler.clear();
      return hata(res, 401, "Kullanıcı adı ya da şifre yanlış.");
    }
    denemeler.delete(ad);
    k.son = t;
    cevap(res, 200, gorunen(k), cerez(req, depo.oturumAc(k)));
  }

  /* ---- kişinin kendi alanı ---- */
  const komut = (k, ad, arg, kaynak) => {
    const r = komutCalistir(k, ad, arg, kaynak);
    k.son = simdi();
    depo.kaydet(k);
    return r;
  };
  const ISARET = ["agent_calistir", "ekip", "akis"];
  async function api(req, res, yol, k) {
    const [, , bolum, kimlik] = yol.split("/"),
      oku = req.method === "GET";
    if (bolum === "ben" && oku) return cevap(res, 200, gorunen(k));
    if (bolum === "durum" && oku)
      return cevap(res, 200, {
        surum: k.surum,
        duyuru: ortak.duyuru,
        duraklat: ortak.duraklat,
        acik: acik(),
        istek: k.istek,
      });
    if (bolum === "sozluk" && oku)
      return cevap(res, 200, {
        ikonlar: IKONLAR,
        kutuphane: KUTUPHANE,
        komutlar: ARACLAR.map((a) => ({
          ad: a.ad,
          baslik: a.baslik,
          aciklama: a.aciklama,
          okur: !!a.okur,
          siler: !!a.siler,
        })),
      });
    if (bolum === "cikis") {
      depo.oturumKapat(k, cerezOku(req));
      return cevap(res, 200, {}, cerez(req, "", 0));
    }
    if (bolum === "mcp-anahtar") {
      if (oku) return hata(res, 405, "Yöntem desteklenmiyor.");
      return cevap(res, 200, { anahtar: depo.anahtarVer(k) });
    }
    if (bolum === "kayit") {
      const i = k.kayitlar.findIndex((x) => x.id === kimlik);
      if (oku) return i < 0 ? hata(res, 404, "Kayıt yok.") : cevap(res, 200, k.kayitlar[i]);
      if (req.method === "DELETE") {
        if (i >= 0) k.kayitlar.splice(i, 1);
        depo.kaydet(k);
        return cevap(res, 200, {});
      }
      const g = await jsonOku(req, res);
      if (!g) return;
      if (
        !/^[\w-]{6,40}$/.test(kimlik || "") ||
        !["sohbet", "akis", "asistan"].includes(g.tur) ||
        !Array.isArray(g.ogeler) ||
        JSON.stringify(g).length > MAKS_KAYIT
      )
        return hata(res, 400, "Kayıt geçersiz ya da çok uzun.");
      const m = (x, n) => String(x ?? "").slice(0, n),
        y = {
          id: kimlik,
          tur: g.tur,
          hedef: m(g.hedef, 40),
          ad: m(g.ad, 80),
          baslik: m(g.baslik, 120),
          zaman: simdi(),
          sure: Number(g.sure) || 0,
          token: Number(g.token) || 0,
          durum: m(g.durum, 20),
          ogeler: g.ogeler,
          mesajlar: Array.isArray(g.mesajlar) ? g.mesajlar : [],
        };
      if (i >= 0) k.kayitlar.splice(i, 1);
      k.kayitlar.unshift(y);
      k.kayitlar.length = Math.min(k.kayitlar.length, KAYIT_SAYISI);
      for (const x of Array.isArray(g.isaretler) ? g.isaretler : []) if (ISARET.includes(x)) k.ilerleme[x] ||= simdi();
      k.son = simdi();
      depo.kaydet(k);
      return cevap(res, 200, { ilerleme: k.ilerleme });
    }
    if (bolum === "komut") {
      const g = await jsonOku(req, res);
      if (!g) return;
      const r = komut(k, String(g.ad), g.arg, "arayuz");
      return r.hata ? hata(res, 422, r.hata) : cevap(res, 200, { ...r, ben: gorunen(k) });
    }
    if (bolum === "vitrin") {
      if (oku)
        return cevap(
          res,
          200,
          ortak.vitrin.map(({ paket, ...x }) => ({
            ...x,
            tur: paket.akis ? "akis" : "agent",
            agentlar: paket.agentlar.map((a) => ({
              ad: a.ad,
              ikon: a.ikon,
              araclar: [...a.araclar, ...a.ozel_araclar].map((t) => t.ad),
            })),
            adimlar: paket.akis?.adimlar.map((d) => d.ad),
            benim: x.sahip === k.ad,
            kopya: x.kopya || 0,
            ...(x.sahip === k.ad
              ? { hedef: paket.akis ? "akis:" + paket.akis.id : "agent:" + paket.agentlar[0]?.eski }
              : {}),
          })),
        );
      const i = ortak.vitrin.findIndex((x) => x.id === kimlik),
        v = ortak.vitrin[i];
      if (req.method === "DELETE") {
        if (!v || (v.sahip !== k.ad && k.rol !== "egitmen"))
          return hata(res, 403, "Bunu yalnızca paylaşan kişi ya da eğitmen kaldırabilir.");
        ortak.vitrin.splice(i, 1);
        depo.ortagiKaydet();
        return cevap(res, 200, {});
      }
      const g = await jsonOku(req, res);
      if (!g) return;
      try {
        if (v) {
          const hedef = paketAc(k, v.paket);
          if (v.sahip !== k.ad) {
            v.kopya = (v.kopya || 0) + 1;
            depo.ortagiKaydet();
          }
          depo.kaydet(k);
          return cevap(res, 200, { hedef, ben: gorunen(k) });
        }
        const p = paketle(k, g.tur === "akis" ? "akis" : "agent", g.id),
          eski = ortak.vitrin.findIndex((x) => x.sahip === k.ad && x.ad === p.ad);
        const kopya = eski >= 0 ? ortak.vitrin.splice(eski, 1)[0].kopya || 0 : 0;
        if (ortak.vitrin.filter((x) => x.sahip === k.ad).length >= 5 || ortak.vitrin.length >= 300)
          return hata(res, 422, "Vitrinde en fazla beş paylaşımın olabilir. Önce birini kaldır.");
        ortak.vitrin.unshift({
          id: rastgele(8),
          sahip: k.ad,
          ad: p.ad,
          ikon: p.ikon,
          aciklama: p.aciklama,
          zaman: simdi(),
          kopya,
          paket: p,
        });
        k.ilerleme.vitrin ||= simdi();
        depo.kaydet(k);
        depo.ortagiKaydet();
        return cevap(res, 200, { ben: gorunen(k) });
      } catch (e) {
        if (e instanceof KomutHatasi) return hata(res, 422, e.message);
        throw e;
      }
    }
    if (bolum === "sinif") {
      if (k.rol !== "egitmen") return hata(res, 403, "Bu bölüm eğitmene açık.");
      // Eğitmen ilerlemeyi görür; sohbetlerin, agent'ların ve sayfaların içeriğini göremez.
      if (oku)
        return cevap(res, 200, {
          kullanilan: ortak.kullanilan,
          toplam: ayar.toplam,
          duraklat: ortak.duraklat,
          duyuru: ortak.duyuru,
          bitis: ayar.bitis,
          kisiler: [...depo.kisiler.values()].map((x) => ({
            ad: x.ad,
            rol: x.rol,
            son: x.son,
            istek: x.istek,
            ilerleme: Object.keys(x.ilerleme),
          })),
        });
      const g = await jsonOku(req, res);
      if (!g) return;
      if (kimlik === "duyuru") {
        const metin = String(g.metin || "")
          .trim()
          .slice(0, 240);
        ortak.duyuru = metin ? { id: rastgele(6), metin } : null;
      } else if (kimlik === "duraklat") ortak.duraklat = !!g.duraklat;
      else if (kimlik === "sifre") {
        const x = depo.bul(String(g.ad || ""));
        if (!x || x.rol === "egitmen") return hata(res, 404, "Katılımcı bulunamadı.");
        const parola = rastgele(6);
        x.sifre = await parolaKur(parola);
        depo.oturumlariKapat(x);
        denemeler.delete(x.ad.toLocaleLowerCase("tr"));
        return cevap(res, 200, { parola });
      } else return hata(res, 404, "Bulunamadı.");
      depo.ortagiKaydet();
      return cevap(res, 200, {});
    }
    return hata(res, 404, "Bulunamadı.");
  }

  /* Anahtar Authorization başlığında ya da adreste (/mcp/itu_...) gelir. Adres biçimi, başlık eklenemeyen istemciler içindir (Claude bağlayıcıları). */
  async function mcp(req, res, adresteki) {
    if (!kendiSayfam(req)) return hata(res, 403, "Bu kaynaktan bağlanılamaz.");
    if (req.method !== "POST") return hata(res, 405, "Yalnızca POST.", { allow: "POST" });
    const b = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || "")?.[1] || adresteki,
      k = b ? depo.anahtardan(b) : depo.oturumdan(cerezOku(req));
    if (!k) return hata(res, 401, "MCP anahtarı geçersiz.", { "www-authenticate": "Bearer" });
    const ham = await govdeOku(req);
    if (ham === null) return hata(res, 413, "İstek çok uzun.", { connection: "close" });
    let j = null;
    try {
      j = JSON.parse(ham);
    } catch {
      /* mcpIstegi 400 döndürür */
    }
    const r = mcpIstegi(req.headers, j, (ad, arg) => komut(k, ad, arg, b ? "mcp" : "asistan"));
    cevap(res, r.durum, r.govde);
  }

  const s = http.createServer(async (req, res) => {
    try {
      const yol = new URL(req.url, "http://x").pathname;
      if (yol === "/mcp") return await mcp(req, res);
      if (yol.startsWith("/mcp/"))
        return /^\/mcp\/itu_[\w-]{20,60}$/.test(yol)
          ? await mcp(req, res, yol.slice(5))
          : hata(res, 404, "Bulunamadı.");
      if (yol === "/v1/durum" && req.method === "GET")
        return cevap(res, 200, { workshop: true, acik: acik(), kullanilan: ortak.kullanilan });
      if (yol.startsWith("/api/") || yol === "/v1/chat/completions") {
        const kisi = depo.oturumdan(cerezOku(req));
        if (req.method !== "GET" && !kendiSayfam(req)) return hata(res, 403, "Bu kaynaktan istek kabul edilmiyor.");
        if (yol === "/v1/chat/completions")
          return req.method === "POST" ? await sohbet(req, res, kisi) : hata(res, 405, "Yalnızca POST.");
        if (yol === "/api/kayit-ol" && req.method === "POST") return await kayitOl(req, res);
        if (yol === "/api/giris" && req.method === "POST") return await girisYap(req, res);
        return kisi ? await api(req, res, yol, kisi) : hata(res, 401, "Önce giriş yap.");
      }
      const ad = yol === "/" ? "index.html" : yol === "/basit/" ? "basit/index.html" : yol.slice(1);
      if (yol === "/basit") {
        res.writeHead(302, { location: "/basit/" });
        return res.end();
      }
      if (!["GET", "HEAD"].includes(req.method) || !DOSYALAR.has(ad)) return hata(res, 404, "Bulunamadı.");
      const icerik = await readFile(join(KOK, ad));
      res.writeHead(200, { "content-type": TUR[extname(ad)], "cache-control": "no-cache", ...BASLIK });
      res.end(req.method === "HEAD" ? undefined : icerik);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) hata(res, 500, "Sunucu hatası.");
      else res.end();
    }
  });
  s.depo = depo;
  return s;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ayar = ayarOku(process.env),
    port = Number(process.env.PORT || 8080),
    s = await sunucuKur(ayar);
  s.listen(port, () =>
    console.log(
      `Stüdyo ${port} portunda. Kapanış: ${new Date(ayar.bitis).toLocaleString("tr-TR")}. En fazla ${ayar.toplam} istek. Kayıtlar: ${ayar.klasor || "yalnızca bellekte"}. ${s.depo.kisiler.size} hesap yüklendi.`,
    ),
  );
  for (const isaret of ["SIGTERM", "SIGINT"])
    process.on(isaret, async () => {
      await s.depo.bosalt();
      process.exit(0);
    });
}
