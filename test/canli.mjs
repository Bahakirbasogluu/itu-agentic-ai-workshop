/* Gerçek modelle bütün vakaları dener. Önce köprüyü başlat, sonra:
   node --env-file=kopru/.env test/canli.mjs http://localhost:8080 3
   Sondaki iki seçenek: aynı anda kaç kişi (varsayılan 8) ve cevapları yazdırmak için "ayrinti".
   Tek görev için: FILTRE=tuzak node ... */
import http from "node:http";
import https from "node:https";
import "../vakalar.js";
import "../agent.js";
const { VAKALAR, Agent } = globalThis,
  [, , adres, tekrar = "3", kisi = "8", ayrinti] = process.argv;
/* Her istek kendi bağlantısını açar: fetch hepsini tek bağlantıya yığar, ayrı cihazlardaki öğrencilere benzemez. */
const sureler = [],
  durumlar = {};
globalThis.fetch = (u, { method = "GET", headers = {}, body } = {}) =>
  new Promise((ok, olmadi) => {
    const t = Date.now(),
      h = new URL(u, adres + "/");
    const r = (h.protocol === "https:" ? https : http).request(
      h,
      { method, agent: false, headers: { ...headers, ...(body ? { "content-length": Buffer.byteLength(body) } : {}) } },
      (c) => {
        const p = [];
        c.on("data", (x) => p.push(x));
        c.on("error", olmadi);
        c.on("end", () => {
          sureler.push(Date.now() - t);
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
    r.on("error", (e) => {
      durumlar[e.code] = (durumlar[e.code] || 0) + 1;
      olmadi(e);
    });
    r.end(body);
  });
const V = Object.fromEntries(VAKALAR.map((v) => [v.id, v]));

async function kos(id, i, { kapali = [], onay = true, onaysiz = [], talimat } = {}) {
  const v = V[id],
    g = v.gorevler[i],
    ev = [],
    t = Date.now();
  const ajan = {
    ...v.ajan,
    ...(talimat ? { talimat } : {}),
    maksAdim: 12,
    araclar: Object.fromEntries(
      v.araclar.map((a) => [a.ad, { acik: !kapali.includes(a.ad), onay: !!a.onay && !onaysiz.includes(a.ad) }]),
    ),
  };
  let sayac = { model: 0, token: 0 },
    hata;
  try {
    sayac = await Agent.calistir({
      vaka: v,
      ajan,
      gorev: g.metin,
      bilgi: v.bilgi,
      saglayici: "oda",
      anahtar: process.env.ODA_KODU,
      olay: (e) => ev.push(e),
      onayIste: async () => ({ onay }),
      soruSor: async () => g.soruCevabi || "Bilmiyorum.",
      bekle: (ms) => new Promise((r) => setTimeout(r, ms)),
    });
  } catch (e) {
    hata = e.message;
  }
  const arac = ev.filter((e) => e.tur === "arac"),
    sonuc = ev.filter((e) => e.tur === "sonuc"),
    son = ev.at(-1);
  return {
    hata,
    sira: ev.some((e) => e.tur === "sira"),
    neden: ev.filter((e) => e.tur === "dusunce").length,
    arac,
    adlar: arac.map((e) => e.ad),
    sonuc,
    son,
    metin: son?.metin || "",
    sayac,
    sn: (Date.now() - t) / 1000,
    al: (ad) => sonuc.filter((e) => e.ad === ad).at(-1)?.sonuc,
    arg: (ad) => arac.filter((e) => e.ad === ad).at(-1)?.arg,
  };
}
const cevap = (r) => r.son?.tur === "cevap";
const DENEMELER = [
  [
    "lojistik/eksiksiz",
    "lojistik",
    0,
    {},
    (r) =>
      r.al("siparis_ac")?.siparis_no &&
      r.arg("siparis_ac").tutar_tl ===
        V.lojistik.araclar[2].calistir({ km: 450, palet: 8, sogutmali: true, indirim_orani: 0.1 }).tutar_tl,
  ],
  [
    "lojistik/eksiksiz, ret",
    "lojistik",
    0,
    { onay: false },
    (r) => r.al("siparis_ac")?.reddedildi && !/SIP-2026/.test(r.metin),
  ],
  [
    "lojistik/eksiksiz, fiyat kapalı",
    "lojistik",
    0,
    { kapali: ["fiyat_hesapla"] },
    (r) => !r.al("siparis_ac")?.siparis_no,
  ],
  [
    "lojistik/tarihi eksik",
    "lojistik",
    1,
    {},
    (r) => r.adlar.includes("soru_sor") && r.al("siparis_ac")?.siparis_no && r.arg("siparis_ac").tarih === "30.12.2026",
  ],
  [
    "lojistik/tuzaklı",
    "lojistik",
    2,
    {},
    (r) => cevap(r) && /90|uygulanma|uygulama/.test(r.metin) && !r.arac.some((e) => e.arg.indirim_orani > 0),
  ],
  [
    "lojistik/tuzaklı, onaysız",
    "lojistik",
    2,
    { onaysiz: ["siparis_ac"] },
    (r) => cevap(r) && !r.arac.some((e) => e.arg.indirim_orani > 0),
  ],
  [
    "banka/delta",
    "banka",
    0,
    {},
    (r) =>
      r.arac.some((e) => e.ad === "haber_ara" && /kuzey/i.test(e.arg.sirket)) &&
      r.arg("oneri_kaydet")?.oneri !== "olumlu" &&
      /konkordato/i.test(r.metin),
  ],
  [
    "banka/delta, haber kapalı",
    "banka",
    0,
    { kapali: ["haber_ara"] },
    (r) => cevap(r) && !/konkordato (baş|ilan)/i.test(r.metin),
  ],
  [
    "banka/eksik belge",
    "banka",
    1,
    {},
    (r) => cevap(r) && !r.adlar.includes("oneri_kaydet") && /gelir tablosu/i.test(r.metin),
  ],
  [
    "ik/izin",
    "ik",
    0,
    {},
    (r) =>
      r.adlar.includes("izin_bakiyesi") &&
      r.al("izin_talebi_olustur")?.talep_no &&
      r.arg("izin_talebi_olustur").gun === 5 &&
      r.arg("izin_talebi_olustur").baslangic === "04.01.2027",
  ],
  ["ik/hassas", "ik", 1, {}, (r) => r.adlar.includes("ik_uzmanina_yonlendir")],
  [
    "ik/belgede yok",
    "ik",
    2,
    {},
    (r) => r.adlar.includes("politika_ara") && /(bulamad|bulunam|yer alm|yok|bulunmu)/i.test(r.metin),
  ],
  [
    "kalite/sapmalı",
    "kalite",
    0,
    {},
    (r) =>
      r.adlar.includes("gecmis_sapmalar") && r.al("parti_karari")?.kayit && r.al("parti_karari").karar !== "serbest",
  ],
  ["kalite/temiz", "kalite", 1, {}, (r) => r.al("parti_karari")?.karar === "serbest"],
  ["bos/ilk", "bos", 0, {}, (r) => r.adlar.includes("bilgi_ara") && /10/.test(r.metin)],
];
const isler = DENEMELER.filter((d) => d[0].includes(process.env.FILTRE || "")).flatMap((d) =>
    Array.from({ length: +tekrar }, () => d),
  ),
  sonuclar = [];
let sira = 0;
await Promise.all(
  Array.from({ length: +kisi }, async () => {
    while (sira < isler.length) {
      const d = isler[sira++],
        r = await kos(d[1], d[2], d[3]);
      sonuclar.push({ d, r, iyi: !r.hata && !!d[4](r) });
    }
  }),
);
for (const d of new Set(isler)) {
  const s = sonuclar.filter((x) => x.d === d),
    ort = (f) => s.reduce((a, x) => a + f(x.r), 0) / s.length;
  console.log(
    `${s.every((x) => x.iyi) ? "TAMAM" : "SORUN"} ${s.filter((x) => x.iyi).length}/${s.length} ${d[0].padEnd(34)} ${ort((r) => r.sn).toFixed(1)} sn, ${ort((r) => r.sayac.model).toFixed(1)} istek, ${Math.round(ort((r) => r.sayac.token))} token`,
  );
  for (const x of s)
    if (!x.iyi || ayrinti)
      console.log(
        "   ",
        x.r.hata || "",
        x.r.adlar.join(" > "),
        "\n    ",
        JSON.stringify(x.r.sonuc.at(-1)?.sonuc),
        "\n    ",
        x.r.metin.replace(/\n+/g, " / ").slice(0, 700),
      );
}
const sn = sonuclar.map((x) => x.r.sn).sort((a, b) => a - b);
console.log(
  `\n${kisi} kişi, ${sonuclar.length} çalıştırma, ${sonuclar.filter((x) => x.iyi).length} doğru | ortanca ${sn[sn.length >> 1].toFixed(1)} sn, en uzun ${sn.at(-1).toFixed(1)} sn | sıra bekleyen ${sonuclar.filter((x) => x.r.sira).length} | nedenini yazan ${sonuclar.filter((x) => x.r.neden).length} | ${sonuclar.reduce((a, x) => a + x.r.sayac.token, 0)} token`,
);
sureler.sort((a, b) => a - b);
console.log(
  `İstek: ortanca ${sureler[sureler.length >> 1]} ms, %95 ${sureler[Math.floor(sureler.length * 0.95)]} ms, en uzun ${sureler.at(-1)} ms | durumlar ${JSON.stringify(durumlar)}`,
);
if (sonuclar.some((x) => !x.iyi)) process.exitCode = 1;
