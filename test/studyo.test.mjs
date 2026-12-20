import test from "node:test";
import assert from "node:assert/strict";
import "../vakalar.js";
import "../agent.js";
import { ayarOku, sunucuKur } from "../kopru/server.mjs";
import { sahteFoundry, dinle } from "./sahte-foundry.mjs";

const { VAKALAR, Agent } = globalThis,
  asilFetch = globalThis.fetch;
const ajanKur = (v, kapali = [], maksAdim = 12) => ({
  ...v.ajan,
  maksAdim,
  araclar: Object.fromEntries(v.araclar.map((a) => [a.ad, { acik: !kapali.includes(a.ad), onay: !!a.onay }])),
});
const kos = async (v, g, ek = {}) => {
  const ev = [];
  const sayac = await Agent.calistir({
    vaka: v,
    ajan: ajanKur(v, ek.kapali, ek.maksAdim),
    gorev: g.metin,
    bilgi: v.bilgi,
    olay: (e) => ev.push(e),
    onayIste: async () => ({ onay: ek.onay ?? true }),
    soruSor: async () => g.soruCevabi || "cevap",
    bekle: async () => {},
    ...ek.ayar,
  });
  return { ev, sayac, son: ev.at(-1) };
};
const ortam = {
  FOUNDRY_ADRES: "x",
  FOUNDRY_ANAHTAR: "gizli-anahtar",
  FOUNDRY_MODEL: "test-dagitim",
  ODA_KODU: "ITU-2026",
  BITIS: "2099-01-01T00:00:00Z",
};
async function kur(env = {}, secenek = {}, foundry = {}) {
  const f = sahteFoundry(foundry),
    fa = await dinle(f.s),
    k = await sunucuKur(ayarOku({ ...ortam, FOUNDRY_ADRES: fa, ...env }), secenek),
    ka = await dinle(k);
  return {
    f,
    ka,
    kapat: () => {
      f.s.close();
      k.close();
      f.s.closeAllConnections();
      k.closeAllConnections();
    },
  };
}
const sor = (ka, govde = { messages: [{ role: "user", content: "selam" }] }, kod = "ITU-2026") =>
  asilFetch(ka + "/v1/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + kod },
    body: typeof govde === "string" ? govde : JSON.stringify(govde),
  });

test("demo: her vaka, her kapalı araç ve her onay kararı düzgün biter", async () => {
  for (const v of VAKALAR)
    for (const g of v.gorevler)
      for (const k of [null, ...v.araclar.map((a) => a.ad)])
        for (const onay of [true, false]) {
          const { son } = await kos(v, g, { kapali: k ? [k] : [], onay, ayar: { demo: g.demo } });
          assert.equal(son.tur, "cevap");
          assert.doesNotMatch(son.metin, /undefined|NaN|null|\[object/, `${v.id}/${g.ad}/${k}/${onay}`);
        }
});
test("demo: haber aracı kapanınca kredi önerisi değişir", async () => {
  const b = VAKALAR.find((v) => v.id === "banka"),
    g = b.gorevler[0];
  assert.match((await kos(b, g, { ayar: { demo: g.demo } })).son.metin, /Öneri: şartlı/);
  assert.match((await kos(b, g, { kapali: ["haber_ara"], ayar: { demo: g.demo } })).son.metin, /Öneri: olumlu/);
});
test("kurallar kodda: yanlış tutar ve sapmalı parti geçemez", () => {
  const arac = (v, a) => VAKALAR.find((x) => x.id === v).araclar.find((x) => x.ad === a);
  assert.ok(
    arac("lojistik", "siparis_ac").calistir({
      eposta: "depo@egetekstil.example",
      nereden: "Bursa",
      nereye: "Ankara",
      palet: 10,
      tutar_tl: 997,
    }).hata,
  );
  assert.ok(arac("kalite", "parti_karari").calistir({ parti_no: "PRT-2611", karar: "serbest" }).hata);
  for (const kotu of ["alert(1)", "1;2", "process", "2**9**9**9", "1/0", ""])
    assert.ok(arac("bos", "hesapla").calistir({ islem: kotu }).hata, kotu);
  assert.equal(arac("bos", "hesapla").calistir({ islem: "(120+80)*0,2" }).sonuc, 40);
});
test("köprü: bütün agent döngüsü, onay ve ret", async () => {
  const o = await kur();
  globalThis.fetch = (u, a) => asilFetch(String(u).startsWith("http") ? u : o.ka + "/" + u, a);
  try {
    const l = VAKALAR[0],
      g = l.gorevler[2],
      ayar = { saglayici: "oda", anahtar: "itu-2026" };
    const a = await kos(l, g, { ayar });
    assert.deepEqual(
      a.ev.filter((e) => e.tur === "arac").map((e) => e.ad),
      ["musteri_bul", "mesafe_bul", "fiyat_hesapla", "siparis_ac"],
    );
    assert.equal(a.ev.filter((e) => e.tur === "sonuc").at(-1).sonuc.durum, "açıldı");
    assert.equal(a.sayac.model, 5);
    const r = await kos(l, g, { onay: false, ayar });
    assert.equal(r.ev.filter((e) => e.tur === "sonuc").at(-1).sonuc.reddedildi, true);
    assert.equal((await kos(l, g, { maksAdim: 2, ayar })).son.tur, "sinir");
    await assert.rejects(kos(l, g, { ayar: { saglayici: "oda", anahtar: "YANLIS" } }), /Oda kodu yanlış/);
    await assert.rejects(kos(l, { ...g, metin: "FILTRE-DENE" }, { ayar }), /Güvenlik filtresi/);
  } finally {
    globalThis.fetch = asilFetch;
    o.kapat();
  }
});
test("köprü: anahtar sızmaz, istemci modeli ve uzunluğu seçemez", async () => {
  const o = await kur();
  try {
    const c = await sor(o.ka, {
      model: "pahali",
      max_completion_tokens: 999999,
      user: "x",
      messages: [{ role: "user", content: "a" }],
    });
    assert.equal(c.status, 200);
    assert.doesNotMatch((await c.text()) + JSON.stringify([...c.headers]), /gizli-anahtar/);
    assert.deepEqual(Object.keys(o.f.gelen[0].govde).sort(), ["max_completion_tokens", "messages", "model"]);
    assert.equal(o.f.gelen[0].govde.max_completion_tokens, 3000);
    for (const yol of [
      "/kopru/server.mjs",
      "/kopru/komutlar.mjs",
      "/platform/../kopru/.env",
      "/kayit/ortak.json",
      "/.env",
      "/..%2f.env",
      "/package.json",
      "/kopru/.env",
    ])
      assert.equal((await asilFetch(o.ka + yol)).status, 404, yol);
    for (const yol of [
      "/",
      "/agent.js",
      "/vakalar.js",
      "/platform/uygulama.js",
      "/platform/stil.css",
      "/basit/",
      "/basit/app.js",
      "/basit/style.css",
    ])
      assert.equal((await asilFetch(o.ka + yol)).status, 200, yol);
  } finally {
    o.kapat();
  }
});
test("köprü: sınırlar ve bozuk istekler", async () => {
  let t = Date.parse("2026-12-24T18:00:00+03:00");
  const o = await kur({ TOPLAM_ISTEK: "5", DAKIKA_ISTEK: "3", BITIS: "2026-12-24T21:00:00+03:00" }, { simdi: () => t });
  try {
    assert.equal((await sor(o.ka, "{bozuk")).status, 400);
    assert.equal((await sor(o.ka, { messages: [] })).status, 400);
    assert.equal((await sor(o.ka, "null")).status, 400);
    assert.equal((await sor(o.ka, "x".repeat(350_000)).catch(() => ({ status: 413 }))).status, 413);
    for (let i = 0; i < 3; i++) assert.equal((await sor(o.ka)).status, 200);
    const y = await sor(o.ka);
    assert.equal(y.status, 429);
    assert.equal(y.headers.get("retry-after"), "60");
    t += 61_000;
    assert.equal((await sor(o.ka)).status, 200);
    assert.equal((await sor(o.ka)).status, 200);
    assert.equal((await sor(o.ka)).status, 403);
    t = Date.parse("2026-12-24T21:00:01+03:00");
    assert.match((await (await sor(o.ka)).json()).error.message, /kapandı/);
    assert.equal((await (await asilFetch(o.ka + "/v1/durum")).json()).acik, false);
  } finally {
    o.kapat();
  }
});
test("köprü: eksik ayarla açılmaz", () => {
  for (const k of Object.keys(ortam)) assert.throws(() => ayarOku({ ...ortam, [k]: "" }), /Eksik ayar/);
  assert.throws(() => ayarOku({ ...ortam, ODA_KODU: "abc" }));
  assert.throws(() => ayarOku({ ...ortam, BITIS: "yarın" }));
  assert.throws(() => ayarOku({ ...ortam, TOPLAM_ISTEK: "0" }));
  assert.equal(
    ayarOku({ ...ortam, FOUNDRY_ADRES: "https://a.services.ai.azure.com/openai/v1/" }).adres,
    "https://a.services.ai.azure.com/openai/v1/chat/completions",
  );
});
test("köprü: 100 katılımcı aynı anda, arada yoğunluk hatasıyla", async () => {
  const o = await kur({ DAKIKA_ISTEK: "5000" }, {}, { yogunHer: 25 });
  globalThis.fetch = (u, a) => asilFetch(o.ka + "/" + u, a);
  try {
    const s = await Promise.allSettled(
      Array.from({ length: 100 }, () =>
        kos(VAKALAR[0], VAKALAR[0].gorevler[2], { ayar: { saglayici: "oda", anahtar: "ITU-2026" } }),
      ),
    );
    const tamam = s.filter((x) => x.status === "fulfilled" && x.value.son.tur === "cevap").length;
    console.log(
      `  100 katılımcıdan ${tamam} tanesi bitirdi, ${o.f.sayi()} istek, çalıştırma başına yaklaşık ${Math.round(s.filter((x) => x.value).reduce((t, x) => t + x.value.sayac.token, 0) / tamam)} token (karakter/3 tahmini)`,
    );
    assert.ok(tamam >= 99);
  } finally {
    globalThis.fetch = asilFetch;
    o.kapat();
  }
});
