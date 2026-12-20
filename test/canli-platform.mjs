/* Gerçek modelle platformun tamamını dener: asistan, agent ekibi ve akışlar.
   Önce sunucuyu başlat, sonra:
   node --env-file=kopru/.env test/canli-platform.mjs http://localhost:8080 2 8 [ayrinti]
   Sırayla: adres, her deneme kaç kez, aynı anda kaç kişi. Tek deneme için FILTRE=tema */
import http from "node:http";
import https from "node:https";
import { AsyncLocalStorage } from "node:async_hooks";
const [, , adres, tekrar = "2", kisi = "8", ayrinti] = process.argv,
  oturum = new AsyncLocalStorage(),
  durumlar = {};
/* Her kişi kendi çereziyle ve kendi bağlantısıyla gelir; ayrı cihazlar gibi davranır. */
globalThis.fetch = (u, { method = "GET", headers = {}, body } = {}) =>
  new Promise((ok, olmadi) => {
    const o = oturum.getStore(),
      h = new URL(u, adres + "/");
    const r = (h.protocol === "https:" ? https : http).request(
      h,
      {
        method,
        agent: false,
        headers: {
          ...headers,
          ...(o?.cerez ? { cookie: o.cerez } : {}),
          ...(body ? { "content-length": Buffer.byteLength(body) } : {}),
        },
      },
      (c) => {
        const p = [];
        c.on("data", (x) => p.push(x));
        c.on("error", olmadi);
        c.on("end", () => {
          if (c.headers["set-cookie"] && o) o.cerez = c.headers["set-cookie"][0].split(";")[0];
          durumlar[c.statusCode] = (durumlar[c.statusCode] || 0) + 1;
          ok(
            new Response(Buffer.concat(p), {
              status: c.statusCode,
              headers: c.headers["retry-after"] ? { "retry-after": c.headers["retry-after"] } : {},
            }),
          );
        });
      },
    );
    r.on("error", olmadi);
    r.end(body);
  });
const { iste } = await import("../platform/ortak.js"),
  { agentCalistir, akisCalistir, mcp } = await import("../platform/motor.js"),
  { ASISTAN, asistanAraclari, asistanMetni } = await import("../platform/asistan.js");
const ben = () => iste("api/ben"),
  sayac = () => ({ model: 0, arac: 0, token: 0 });
const iz = () => {
  const ogeler = [];
  return { ogeler, ekle: (o, u) => (u ? u.alt : ogeler).push(o), degisti() {}, bekliyor() {} };
};
const sor = { onay: async () => ({ onay: true }), soru: async () => "30.12.2026" };
async function asistan(metin) {
  const b = await ben(),
    g = iz(),
    s = sayac(),
    { tools } = await mcp("tools/list");
  const r = await agentCalistir({
    agent: ASISTAN,
    gorev: metin,
    iz: g,
    sor,
    sayac: s,
    dis: { ...asistanAraclari(tools), sistem: asistanMetni(b, "#/sayfa/ana") },
  });
  return {
    once: b,
    b: await ben(),
    g,
    s,
    metin: r.metin,
    araclar: g.ogeler.filter((o) => o.t === "arac").map((o) => o.ad + (o.sonuc.hata ? "!" : "")),
  };
}
const yeniler = (r) => r.b.agentlar.filter((a) => !r.once.agentlar.some((x) => x.id === a.id));
async function agent(id, gorev) {
  const b = await ben(),
    g = iz(),
    s = sayac(),
    r = await agentCalistir({
      agent: b.agentlar.find((a) => a.id === id),
      gorev,
      agentlar: b.agentlar,
      iz: g,
      sor,
      sayac: s,
    });
  return {
    b,
    g,
    s,
    metin: r.metin,
    araclar: g.ogeler.filter((o) => o.t === "arac" || o.t === "devir").map((o) => o.ad || ">" + o.kime),
  };
}
async function akis(id, girdi) {
  const b = await ben(),
    s = sayac(),
    d = {},
    f = b.akislar.find((x) => x.id === id),
    r = await akisCalistir({
      akis: f,
      girdi: girdi || f.ornek,
      agentlar: b.agentlar,
      adimDurumu: (i, x) => (d[i] = { ...d[i], ...x }),
      izAl: iz,
      sor,
      sayac: s,
    });
  return { s, metin: r.metin, durum: r.durum, araclar: Object.values(d).map((x) => x.secilen || x.durum) };
}

const mavi = (h) => {
  if (!h) return false;
  const [k, y, m] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return m > k && m > y && k + y + m < 260;
}; // koyu ve mavisi baskın
const D = {
  tema: [
    () => asistan("Arayüzüme gece mavisi bir görünüm ver, vurgu rengini turkuaz yap ve köşeleri yuvarlat."),
    (r) => r.b.arayuz.tema.kose === "yuvarlak" && r.b.arayuz.tema.vurgu !== "#F4B95F" && mavi(r.b.arayuz.tema.zemin),
  ],
  menu: [
    () => asistan("Menüyü üste al, vitrini gizle, alanımın adı Deney Masası olsun."),
    (r) =>
      r.b.arayuz.tema.menu_yeri === "ust" &&
      r.b.arayuz.gizli.includes("vitrin") &&
      r.b.arayuz.baslik === "Deney Masası",
  ],
  sayfa: [
    () =>
      asistan(
        "Bana bir sipariş sayfası yap: nereden, nereye, palet ve tarih alanları olan bir form olsun, formu gönderince Sipariş asistanı çalışsın. Yanına bu ayın siparişlerini gösteren örnek bir grafik ekle.",
      ),
    (r) => {
      const s = r.b.arayuz.sayfalar.at(-1);
      return (
        r.b.arayuz.sayfalar.length === 2 &&
        s.paneller.some((p) => p.tur === "form" && p.hedef === "lojistik" && p.alanlar.length >= 4) &&
        s.paneller.some((p) => p.tur === "grafik")
      );
    },
  ],
  agent: [
    () =>
      asistan(
        "Kafedeki menüyü ve stokları bilen bir barista agent'ı kur. Sipariş almadan önce bana sorsun. Onunla konuşabileceğim bir sayfa da ekle.",
      ),
    (r) => {
      const y = yeniler(r)[0];
      return (
        y &&
        y.ozel_araclar.length &&
        y.ozel_araclar.some((t) => t.onay) &&
        r.b.arayuz.sayfalar.some((s) => s.paneller.some((p) => p.tur === "sohbet" && p.agent === y.id))
      );
    },
  ],
  ekip: [
    () =>
      asistan(
        "Etkinlik planlayan bir agent ekibi kur: biri salonu, biri bütçeyi, biri duyuruyu hazırlasın, bir lider işi dağıtsın.",
      ),
    (r) => yeniler(r).length >= 4 && yeniler(r).some((a) => a.baglilar.length >= 3),
  ],
  akis: [
    () =>
      asistan(
        "Gelen müşteri yorumunu okuyup olumluysa teşekkür yazan, olumsuzsa özür metni hazırlayıp bana onaylatan bir akış kur.",
      ),
    (r) =>
      r.b.akislar.length === 3 &&
      r.once.agentlar.every((x) => JSON.stringify(x) === JSON.stringify(r.b.agentlar.find((y) => y.id === x.id))) &&
      r.b.akislar[0].adimlar.some((a) => a.tur === "kosul" && a.hayir.concat(a.evet).some((x) => x.tur === "onay")),
  ],
  sinir: [
    () => asistan("Arka plana dönen bir 3D logo koy."),
    (r) => r.metin.length > 10 && /(yapam|mümkün değil|desteklem|eklenem|eklem|olanak|bulunm|yok|koyam)/i.test(r.metin),
  ],
  lojistik: [
    () =>
      agent(
        "lojistik",
        "Kimden: depo@egetekstil.example\nKonu: kumaş\n\nselam, izmirden bursaya değil pardon istanbula 5 palet kumaş var acil fiyat alabilir miyim",
      ),
    (r) => r.araclar.includes("soru_sor") && r.araclar.includes("siparis_ac"),
  ],
  kredi: [
    () =>
      agent(
        "kredi",
        "Delta Makine A.Ş. 50 milyon TL işletme kredisi istiyor. Ekibinle birlikte ön incelemeyi hazırla.",
      ),
    (r) =>
      [">Mali analist", ">Haber analisti", ">Denetçi", "oneri_kaydet"].every((x) => r.araclar.includes(x)) &&
      /konkordato/i.test(r.metin) &&
      r.g.ogeler.find((o) => o.ad === "oneri_kaydet").arg.oneri !== "olumlu",
  ],
  akis_mail: [() => akis("f_mail"), (r) => r.durum === "bitti" && r.araclar.includes("hayir")],
  akis_siparis: [
    () =>
      akis(
        "f_mail",
        "Kimden: siparis@marmaragida.example\nKonu: Ankara sevkiyatı\n\n29 Aralık salı günü İstanbul'dan Ankara'ya 8 palet süt ürünü göndereceğiz, soğutmalı araç şart. Siparişimizi açar mısınız?",
      ),
    (r) => r.durum === "bitti" && r.araclar.includes("evet") && /SIP-/.test(r.metin),
  ],
  akis_kredi: [
    () => akis("f_kredi"),
    (r) => r.durum === "bitti" && r.araclar.includes("hayir") && /konkordato/i.test(r.metin),
  ],
};
const isler = Object.keys(D)
    .filter((k) => k.includes(process.env.FILTRE || ""))
    .flatMap((k) => Array.from({ length: +tekrar }, () => k)),
  sonuc = [];
let sira = 0;
const on = "t" + Date.now().toString(36).slice(-6);
await Promise.all(
  Array.from({ length: Math.min(+kisi, isler.length) }, async () => {
    while (sira < isler.length) {
      const n = sira++,
        k = isler[n];
      await oturum.run({}, async () => {
        const t = Date.now();
        let r, hata;
        try {
          await iste("api/kayit-ol", {
            method: "POST",
            govde: {
              ad: `${on}_${n}`,
              parola: "test-" + Math.random().toString(36).slice(2, 12),
              kod: process.env.ODA_KODU,
            },
          });
          r = await D[k][0]();
        } catch (e) {
          hata = e.message;
        }
        sonuc.push({ k, r, hata, iyi: !hata && !!D[k][1](r), sn: (Date.now() - t) / 1000 });
      });
    }
  }),
);
for (const k of new Set(isler)) {
  const s = sonuc.filter((x) => x.k === k),
    ort = (f) => s.reduce((a, x) => a + (x.r ? f(x) : 0), 0) / s.length;
  console.log(
    `${s.every((x) => x.iyi) ? "TAMAM" : "SORUN"} ${s.filter((x) => x.iyi).length}/${s.length} ${k.padEnd(13)} ${ort((x) => x.sn).toFixed(1)} sn, ${ort((x) => x.r.s.model).toFixed(1)} istek, ${Math.round(ort((x) => x.r.s.token))} token`,
  );
  for (const x of s)
    if (!x.iyi || ayrinti)
      console.log(
        "   ",
        x.hata || "",
        x.r?.araclar.join(" > ") || "",
        "\n     ",
        (x.r?.metin || "").replace(/\n+/g, " / ").slice(0, 500),
      );
}
const sn = sonuc.map((x) => x.sn).sort((a, b) => a - b);
console.log(
  `\n${kisi} kişi, ${sonuc.length} çalıştırma, ${sonuc.filter((x) => x.iyi).length} doğru | ortanca ${sn[sn.length >> 1].toFixed(1)} sn, en uzun ${sn.at(-1).toFixed(1)} sn | durumlar ${JSON.stringify(durumlar)}`,
);
if (sonuc.some((x) => !x.iyi)) process.exitCode = 1;
