import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ayarOku, DOSYALAR, sunucuKur } from "../kopru/server.mjs";
import { ARACLAR, IKONLAR, KUTUPHANE, komutCalistir, yeniAlan } from "../kopru/komutlar.mjs";
const KUTUPHANE_ADLARI = KUTUPHANE.map((a) => a.ad);
import { sahteFoundry, dinle } from "./sahte-foundry.mjs";

const asilFetch = globalThis.fetch,
  ORTAM = {
    FOUNDRY_ANAHTAR: "gizli-anahtar",
    FOUNDRY_MODEL: "test-dagitim",
    ODA_KODU: "ITU-2026",
    EGITMEN_KODU: "egitmen-kodu-1",
    BITIS: "2099-01-01T00:00:00Z",
  };
async function kur(env = {}, secenek) {
  const f = sahteFoundry(),
    k = await sunucuKur(ayarOku({ ...ORTAM, FOUNDRY_ADRES: await dinle(f.s), ...env }), secenek),
    adres = await dinle(k);
  return {
    f,
    k,
    adres,
    kapat: () => {
      for (const s of [f.s, k]) {
        s.close();
        s.closeAllConnections();
      }
    },
  };
}
class Kisi {
  constructor(adres) {
    this.adres = adres;
  }
  async git(yol, method = "GET", govde, baslik = {}) {
    const c = await asilFetch(this.adres + "/" + yol, {
      method,
      headers: {
        ...(this.cerez ? { cookie: this.cerez } : {}),
        ...(govde !== undefined ? { "content-type": "application/json" } : {}),
        ...baslik,
      },
      body: govde !== undefined ? JSON.stringify(govde) : undefined,
    });
    const s = c.headers.get("set-cookie");
    if (s) {
      this.sonCerez = s;
      this.cerez = s.split(";")[0];
    }
    return { durum: c.status, j: await c.json().catch(() => null) };
  }
  kaydol(ad, kod = "ITU-2026", parola = "parola-123") {
    return this.git("api/kayit-ol", "POST", { ad, parola, kod });
  }
  komut(ad, arg = {}) {
    return this.git("api/komut", "POST", { ad, arg });
  }
}
const alan = (ad = "deneme") => ({ ad, surum: 1, degisiklikler: [], ilerleme: {}, ...yeniAlan(ad) });

test("hesap: kod, şifre, aynı ad, giriş, çıkış ve roller", async () => {
  const o = await kur();
  try {
    const a = new Kisi(o.adres);
    assert.equal((await a.kaydol("ayse", "YANLIS")).durum, 403);
    assert.equal((await a.kaydol("ayse", "ITU-2026", "kisa")).durum, 400);
    for (const kotu of ["ab", "x".repeat(25), "a b c", "<b>ad</b>", "../x"])
      assert.equal((await a.kaydol(kotu)).durum, 400, kotu);
    const r = await a.kaydol("Ayşe", "itu-2026");
    assert.equal(r.durum, 201);
    assert.equal(r.j.rol, "katilimci");
    assert.match(a.sonCerez, /HttpOnly; SameSite=Lax/);
    assert.doesNotMatch(JSON.stringify(r.j), /sifre|ozet|tuz|oturum/);
    assert.equal((await new Kisi(o.adres).kaydol("AYŞE")).durum, 409);
    assert.equal((await a.git("api/cikis", "POST", {})).durum, 200);
    assert.equal((await a.git("api/ben")).durum, 401);
    assert.equal((await a.git("api/giris", "POST", { ad: "ayşe", parola: "yanlis-parola" })).durum, 401);
    assert.equal((await a.git("api/giris", "POST", { ad: "ayşe", parola: "parola-123" })).durum, 200);
    assert.equal((await a.git("api/ben")).j.ad, "Ayşe");
    assert.equal((await a.git("api/sinif")).durum, 403);
    assert.equal((await a.git("api/sinif/duraklat", "POST", { duraklat: true })).durum, 403);
    const e = new Kisi(o.adres);
    assert.equal((await e.kaydol("hoca", "egitmen-kodu-1")).j.rol, "egitmen");
    const kaba = new Kisi(o.adres);
    for (let i = 0; i < 8; i++) await kaba.git("api/giris", "POST", { ad: "ayşe", parola: "deneme" + i + "xx" });
    assert.equal((await kaba.git("api/giris", "POST", { ad: "ayşe", parola: "parola-123" })).durum, 429);
    const y = await e.git("api/sinif/sifre", "POST", { ad: "ayşe" });
    assert.ok(y.j.parola.length >= 8);
    assert.equal((await a.git("api/ben")).durum, 401);
    assert.equal((await a.git("api/giris", "POST", { ad: "ayşe", parola: y.j.parola })).durum, 200);
    assert.equal((await e.git("api/sinif/sifre", "POST", { ad: "hoca" })).durum, 404);
  } finally {
    o.kapat();
  }
});

test("her kişi yalnızca kendi alanını görür ve değiştirir", async () => {
  const o = await kur();
  try {
    const a = new Kisi(o.adres),
      b = new Kisi(o.adres),
      e = new Kisi(o.adres);
    await a.kaydol("ali");
    await b.kaydol("veli");
    await e.kaydol("hoca", "egitmen-kodu-1");
    await a.komut("tema_degistir", { vurgu: "#112233" });
    await a.komut("agent_olustur", { ad: "Gizli Plan", aciklama: "x", rol: "x", talimat: "x" });
    assert.equal(
      (
        await a.git("api/kayit/k_sohbet1", "PUT", {
          tur: "sohbet",
          hedef: "bos",
          ad: "x",
          baslik: "özel konu",
          ogeler: [{ t: "kisi", metin: "sır" }],
          isaretler: ["agent_calistir", "uydurma"],
        })
      ).durum,
      200,
    );
    const bv = JSON.stringify((await b.git("api/ben")).j);
    assert.doesNotMatch(bv, /112233|Gizli Plan|özel konu/);
    assert.equal((await b.git("api/kayit/k_sohbet1")).durum, 404);
    assert.equal((await e.git("api/kayit/k_sohbet1")).durum, 404);
    const s = (await e.git("api/sinif")).j;
    assert.deepEqual(Object.keys(s.kisiler[0]).sort(), ["ad", "ilerleme", "istek", "rol", "son"]);
    assert.doesNotMatch(JSON.stringify(s), /sır|özel konu|Gizli Plan/);
    assert.deepEqual(s.kisiler.find((x) => x.ad === "ali").ilerleme, ["agent_calistir"]);
    for (const yol of ["api/ben", "api/sozluk", "api/vitrin", "api/sinif"])
      assert.equal((await new Kisi(o.adres).git(yol)).durum, 401, yol);
    for (const origin of ["https://kotu.example", "null"]) {
      assert.equal(
        (await a.git("api/komut", "POST", { ad: "tema_degistir", arg: { mod: "koyu" } }, { origin })).durum,
        403,
      );
      assert.equal((await a.git("mcp", "POST", {}, { origin })).durum, 403);
      assert.equal(
        (await a.git("v1/chat/completions", "POST", { messages: [{ role: "user", content: "a" }] }, { origin })).durum,
        403,
      );
    }
    assert.equal(
      (
        await a.git("api/kayit/k_sohbet2", "PUT", {
          tur: "sohbet",
          ogeler: [{ t: "kisi", metin: "x".repeat(130_000) }],
        })
      ).durum,
      400,
    );
  } finally {
    o.kapat();
  }
});

test("kayıtlar sunucu yeniden başlayınca kalır, düz şifre yazılmaz", async () => {
  const klasor = await mkdtemp(join(tmpdir(), "studyo-"));
  let o = await kur({ KAYIT_KLASORU: klasor });
  try {
    const a = new Kisi(o.adres);
    await a.kaydol("ali");
    await a.komut("menu_duzenle", { baslik: "Kalıcı" });
    const { anahtar } = (await a.git("api/mcp-anahtar", "POST", {})).j;
    await a.git("v1/chat/completions", "POST", { messages: [{ role: "user", content: "selam" }] });
    await o.k.depo.bosalt();
    o.kapat();
    const dosyalar = await readdir(klasor),
      hepsi = (await Promise.all(dosyalar.map((d) => readFile(join(klasor, d), "utf8")))).join("");
    assert.equal(dosyalar.length, 2);
    assert.ok(!hepsi.includes("parola-123") && !hepsi.includes(anahtar) && !hepsi.includes(a.cerez.split("=")[1]));
    o = await kur({ KAYIT_KLASORU: klasor });
    a.adres = o.adres;
    const b = (await a.git("api/ben")).j;
    assert.equal(b.arayuz.baslik, "Kalıcı");
    assert.equal(b.istek, 1);
    assert.equal((await a.git("v1/durum")).j.kullanilan, 1);
    const m = new Kisi(o.adres);
    assert.equal(
      (await m.git("mcp", "POST", { jsonrpc: "2.0", id: 1, method: "ping" }, { authorization: "Bearer " + anahtar }))
        .durum,
      200,
    );
  } finally {
    o.kapat();
    await rm(klasor, { recursive: true });
  }
});

test("MCP: yeni ve eski sürüm, anahtar, başlık denetimi ve hatalar", async () => {
  const o = await kur();
  try {
    const a = new Kisi(o.adres);
    await a.kaydol("ali");
    const { anahtar } = (await a.git("api/mcp-anahtar", "POST", {})).j,
      dis = new Kisi(o.adres),
      yetki = { authorization: "Bearer " + anahtar };
    const eski = (method, params, ek) =>
      dis.git("mcp", "POST", { jsonrpc: "2.0", id: 7, method, params }, { ...yetki, ...ek });
    const yeni = (method, params = {}, ek = {}) =>
      dis.git(
        "mcp",
        "POST",
        {
          jsonrpc: "2.0",
          id: 8,
          method,
          params: {
            ...params,
            _meta: {
              "io.modelcontextprotocol/protocolVersion": "2026-07-28",
              "io.modelcontextprotocol/clientCapabilities": {},
            },
          },
        },
        {
          ...yetki,
          "mcp-protocol-version": "2026-07-28",
          "mcp-method": method,
          ...(params.name ? { "mcp-name": params.name } : {}),
          ...ek,
        },
      );
    assert.equal((await dis.git("mcp", "POST", { jsonrpc: "2.0", id: 1, method: "tools/list" })).durum, 401);
    assert.equal((await dis.git("mcp", "GET", undefined, yetki)).durum, 405);
    const i = await eski("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "t", version: "1" },
    });
    assert.equal(i.j.result.protocolVersion, "2025-06-18");
    assert.equal(i.j.result.serverInfo.name, "agent-studyosu");
    assert.equal(
      (await dis.git("mcp", "POST", { jsonrpc: "2.0", method: "notifications/initialized" }, yetki)).durum,
      202,
    );
    assert.equal((await eski("tools/list")).j.result.tools.length, ARACLAR.length);
    const d = (await yeni("server/discover")).j.result;
    assert.equal(d.resultType, "complete");
    assert.ok(d.supportedVersions.includes("2026-07-28"));
    const t = await yeni("tools/call", { name: "tema_degistir", arguments: { vurgu: "#00aa88" } });
    assert.equal(t.j.result.isError, false);
    assert.match(t.j.result.content[0].text, /vurgu rengi/);
    const b = (await a.git("api/ben")).j;
    assert.equal(b.arayuz.tema.vurgu, "#00aa88");
    assert.equal(b.degisiklikler[0].kaynak, "mcp");
    assert.ok(b.ilerleme.mcp);
    const h = await yeni("tools/call", { name: "tema_degistir", arguments: { vurgu: "kirmizi" } });
    assert.equal(h.j.result.isError, true);
    assert.equal((await yeni("tools/list", {}, { "mcp-method": "ping" })).j.error.code, -32020);
    assert.equal((await yeni("tools/call", { name: "geri_al" }, { "mcp-name": "agent_sil" })).j.error.code, -32020);
    assert.equal(
      (
        await yeni(
          "tools/call",
          { name: "geri_al" },
          { "mcp-name": "=?base64?" + Buffer.from("geri_al").toString("base64") + "?=" },
        )
      ).j.result.isError,
      false,
    );
    assert.equal((await yeni("olmayan")).durum, 404);
    assert.equal((await eski("olmayan")).j.error.code, -32601);
    assert.equal((await eski("tools/call", { name: "uydurma" })).j.error.code, -32602);
    const s = await dis.git(
      "mcp",
      "POST",
      {
        jsonrpc: "2.0",
        id: 1,
        method: "ping",
        params: { _meta: { "io.modelcontextprotocol/protocolVersion": "1900-01-01" } },
      },
      { ...yetki, "mcp-protocol-version": "1900-01-01", "mcp-method": "ping" },
    );
    assert.equal(s.durum, 400);
    assert.equal(s.j.error.code, -32022);
    // Başlık ekleyemeyen istemciler (Claude bağlayıcıları) anahtarı adreste taşır
    const adres = (yol, method = "tools/list") => dis.git(yol, "POST", { jsonrpc: "2.0", id: 9, method });
    assert.equal((await adres("mcp/" + anahtar)).j.result.tools.length, ARACLAR.length);
    assert.equal((await adres("mcp/itu_yanlis-anahtar-0123456789")).durum, 401);
    assert.equal((await adres("mcp/" + anahtar + "/x")).durum, 404);
    await a.git("api/mcp-anahtar", "POST", {});
    assert.equal((await eski("ping")).durum, 401);
    assert.equal((await adres("mcp/" + anahtar, "ping")).durum, 401);
  } finally {
    o.kapat();
  }
});

test("komutlar: geçersiz istek alanı bozmaz, geri alma eski hali getirir", () => {
  const k = alan(),
    c = (ad, arg) => komutCalistir(k, ad, arg, "asistan"),
    once = JSON.stringify([k.arayuz, k.agentlar, k.akislar]);
  const kotu = [
    ["tema_degistir", {}],
    ["tema_degistir", { vurgu: "red" }],
    ["tema_degistir", { renk: "#fff" }],
    ["tema_degistir", { yazi_boyu: 90 }],
    ["panel_ekle", { panel: { tur: "html", metin: "<script>" } }],
    ["panel_ekle", { panel: { tur: "baglanti", baglantilar: [{ ad: "x", url: "javascript:alert(1)" }] } }],
    ["panel_ekle", { panel: { tur: "sohbet", agent: "yok" } }],
    ["panel_ekle", { panel: { tur: "form", alanlar: [], hedef_tur: "agent", hedef: "bos", sablon: "x" } }],
    ["sayfa_sil", { sayfa: "ana" }],
    ["agent_olustur", { ad: "x" }],
    ["agent_olustur", { ad: "Denetçi", aciklama: "x", rol: "x", talimat: "x" }],
    ["agent_olustur", { ad: "y", aciklama: "x", rol: "x", talimat: "x", araclar: [{ ad: "dosya_sil" }] }],
    ["akis_olustur", { ad: "z", adimlar: [{ tur: "agent", ad: "a", agent: "yok" }] }],
    ["akis_olustur", { ad: "z", adimlar: [{ tur: "paralel", ad: "p", kollar: [[]] }] }],
    [
      "akis_olustur",
      {
        ad: "z",
        adimlar: [
          { tur: "metin", ad: "a" },
          { tur: "metin", ad: "A" },
        ],
      },
    ],
    ["agent_guncelle", { agent: "bos", ad: "Denetçi" }],
    ["geri_al", {}],
    ["__proto__", {}],
  ];
  for (const [ad, arg] of kotu) {
    const r = c(ad, arg);
    assert.ok(r.hata, ad + JSON.stringify(arg));
    assert.equal(JSON.stringify([k.arayuz, k.agentlar, k.akislar]), once, ad);
  }
  assert.ok(
    c("sayfa_ekle", {
      ad: "Kafe",
      paneller: [
        { tur: "tablo", sutunlar: ["a", "b"], satirlar: [["1"], ["1", "2", "3"]] },
        { tur: "sohbet", agent: "kulüp asistanı" },
      ],
    }).sonuc.tamam,
  );
  const s = k.arayuz.sayfalar[1];
  assert.deepEqual(s.paneller[0].satirlar, [
    ["1", ""],
    ["1", "2"],
  ]);
  assert.equal(s.paneller[1].agent, "bos");
  assert.ok(c("agent_sil", { agent: "Mali analist" }).sonuc.tamam);
  assert.ok(!k.agentlar.find((a) => a.id === "kredi").baglilar.includes("mali"));
  for (let i = 0; i < 2; i++) assert.ok(c("geri_al", {}).sonuc.tamam);
  assert.equal(JSON.stringify([k.arayuz, k.agentlar, k.akislar]), once);
  assert.equal({}.polluted, undefined);
  assert.ok(
    JSON.stringify(ARACLAR.map((a) => a.sema)).match(/"pattern":"[^"]*\\\\p\{/) === null,
    "modelin kabul etmediği desen",
  );
});

test("ilk sürümde açılan hesap yeni ana sayfaya geçer, kendi panelleri kalır", async () => {
  const { uyarla } = await import("../kopru/komutlar.mjs"),
    k = alan("baha");
  assert.equal(k.arayuz.baslik, "Merhaba, Baha");
  assert.equal(yeniAlan("ışık").arayuz.baslik, "Merhaba, Işık");
  assert.equal(yeniAlan("inci").arayuz.baslik, "Merhaba, İnci");
  delete k.arayuz.surum;
  k.arayuz.baslik = "baha alanı";
  k.arayuz.sayfalar[0].paneller = [
    { id: "1", tur: "gorevler", baslik: "Bugün yapılacaklar" },
    { id: "2", tur: "not", baslik: "Notum", metin: "x" },
    { id: "3", tur: "calismalar", baslik: "Son çalışmalar" },
  ];
  uyarla(k);
  assert.equal(k.arayuz.baslik, "Merhaba, Baha");
  assert.deepEqual(
    k.arayuz.sayfalar[0].paneller.map((p) => p.id),
    ["2"],
  );
  k.arayuz.baslik = "Benim";
  uyarla(k);
  assert.equal(k.arayuz.baslik, "Benim");
  const ik = k.agentlar.find((x) => x.id === "ik");
  Object.assign(ik, {
    rol: "Bir şirketin çalışanlarına yardım eden İK asistanısın. Şu an Elif Kaya ile konuşuyorsun.",
    gorevler: [{ ad: "İzin talebi", metin: "4-8 Ocak arasında izne çıkmak istiyorum." }],
  });
  uyarla(k);
  assert.doesNotMatch(ik.rol, /Elif/);
  assert.match(ik.gorevler.map((g) => g.metin).join(), /sicilim 1042/);
});

test("İK asistanı kişiyi tanımaz, bakiye ve talep kişiye göre", () => {
  const a = Object.fromEntries(globalThis.VAKALAR.find((v) => v.id === "ik").araclar.map((t) => [t.ad, t.calistir]));
  assert.ok(a.izin_bakiyesi({ calisan: "Ahmet" }).hata);
  assert.equal(a.izin_bakiyesi({ calisan: "mert demir" }).kalan, 2);
  assert.equal(a.izin_bakiyesi({ calisan: "931" }).calisan, "Zeynep Arslan");
  assert.ok(a.izin_talebi_olustur({ calisan: "1187", gun: 5 }).hata);
  assert.equal(a.izin_talebi_olustur({ calisan: "Elif Kaya", gun: 5 }).talep_no, "IZN-1042-5");
});

test("uzun konuşmada modele yalnızca son turlar gider, araç çağrısı ile cevabı ayrılmaz", async () => {
  const { gecmisKirp } = await import("../platform/motor.js"),
    tur = (i) => [
      { role: "user", content: "s" + i },
      { role: "assistant", content: null, tool_calls: [{ id: "c" + i }] },
      { role: "tool", tool_call_id: "c" + i, content: "{}" },
      { role: "assistant", content: "c" + i },
    ];
  const l = Array.from({ length: 40 }, (_, i) => tur(i)).flat(),
    k = gecmisKirp(l, 8);
  assert.equal(k.length, 32);
  assert.equal(k[0].content, "s32");
  assert.equal(gecmisKirp(l, 3)[0].content, "s37");
  assert.equal(gecmisKirp(l, 100, 10).length, 8);
  assert.equal(gecmisKirp(tur(1), 8).length, 4);
});

test("vitrin: ekip ve akış kopyalanır, başkasının paylaşımı silinemez", async () => {
  const o = await kur();
  try {
    const a = new Kisi(o.adres),
      b = new Kisi(o.adres),
      e = new Kisi(o.adres);
    await a.kaydol("ali");
    await b.kaydol("veli");
    await e.kaydol("hoca", "egitmen-kodu-1");
    await a.git("api/vitrin", "POST", { tur: "agent", id: "kredi" });
    await a.git("api/vitrin", "POST", { tur: "akis", id: "f_mail" });
    await a.git("api/vitrin", "POST", { tur: "akis", id: "f_mail" });
    const l = (await b.git("api/vitrin")).j;
    assert.equal(l.length, 2);
    const ekip = l.find((x) => x.tur === "agent"),
      akis = l.find((x) => x.tur === "akis");
    assert.equal(ekip.agentlar.length, 4);
    assert.equal(ekip.hedef, undefined);
    assert.deepEqual((await a.git("api/vitrin")).j.map((x) => x.hedef).sort(), ["agent:kredi", "akis:f_mail"]);
    const r = await b.git("api/vitrin/" + ekip.id, "POST", {}),
      y = r.j.ben.agentlar.find((x) => "agent:" + x.id === r.j.hedef);
    assert.equal(y.ad, "Kredi ekip lideri 2");
    assert.equal(y.baglilar.length, 3);
    assert.ok(y.baglilar.every((i) => r.j.ben.agentlar.some((x) => x.id === i && x.grup === "Vitrinden")));
    const f = await b.git("api/vitrin/" + akis.id, "POST", {}),
      yf = f.j.ben.akislar[0];
    assert.ok(f.j.ben.agentlar.some((x) => x.id === yf.adimlar[0].agent && x.grup === "Vitrinden"));
    await a.git("api/vitrin/" + ekip.id, "POST", {});
    assert.equal(
      (await a.git("api/vitrin")).j.find((x) => x.id === ekip.id).kopya,
      1,
      "sahibin kendi kopyası sayılmaz",
    );
    assert.equal((await b.git("api/vitrin/" + ekip.id, "DELETE")).durum, 403);
    assert.equal((await e.git("api/vitrin/" + ekip.id, "DELETE")).durum, 200);
    assert.equal((await a.git("api/vitrin/" + akis.id, "DELETE")).durum, 200);
    assert.equal((await b.git("api/vitrin")).j.length, 0);
  } finally {
    o.kapat();
  }
});

test("eğitmen modeli durdurur, kişi başı sınır çalışır", async () => {
  const o = await kur({ KISI_ISTEK: "3" });
  try {
    const a = new Kisi(o.adres),
      e = new Kisi(o.adres);
    await a.kaydol("ali");
    await e.kaydol("hoca", "egitmen-kodu-1");
    const sor = (k) => k.git("v1/chat/completions", "POST", { messages: [{ role: "user", content: "a" }] });
    await e.git("api/sinif/duraklat", "POST", { duraklat: true });
    assert.equal((await sor(a)).durum, 423);
    assert.equal((await sor(e)).durum, 200);
    assert.equal((await a.git("api/durum")).j.duraklat, true);
    await e.git("api/sinif/duraklat", "POST", { duraklat: false });
    await e.git("api/sinif/duyuru", "POST", { metin: " Mola " });
    assert.equal((await a.git("api/durum")).j.duyuru.metin, "Mola");
    for (let i = 0; i < 3; i++) assert.equal((await sor(a)).durum, 200);
    assert.equal((await sor(a)).durum, 403);
  } finally {
    o.kapat();
  }
});

test("motor: ekip aynı anda çalışır, onay ve akış kolları doğru yürür", async () => {
  const o = await kur();
  const a = new Kisi(o.adres);
  await a.kaydol("ali");
  globalThis.fetch = (u, s = {}) => asilFetch(o.adres + "/" + u, { ...s, headers: { ...s.headers, cookie: a.cerez } });
  try {
    const { agentCalistir, akisCalistir } = await import("../platform/motor.js"),
      k = alan(),
      hareket = [];
    const iz = () => {
        const ogeler = [];
        return {
          ogeler,
          ekle: (x, u) => (u ? u.alt : ogeler).push(x),
          degisti() {},
          bekliyor() {},
          hareket: (h) => hareket.push(h.tur + ":" + (h.kime || h.agent || h.ad)),
        };
      },
      sayac = { model: 0, arac: 0, token: 0 },
      g = iz();
    const r = await agentCalistir({
      agent: k.agentlar.find((x) => x.id === "kredi"),
      gorev: "incele",
      agentlar: k.agentlar,
      iz: g,
      sor: {},
      sayac,
    });
    assert.equal(r.metin, "hazır");
    assert.deepEqual(
      g.ogeler.filter((x) => x.t === "devir").map((x) => [x.kime, x.durum, x.sonuc]),
      [
        ["Mali analist", "bitti", "hazır"],
        ["Haber analisti", "bitti", "hazır"],
      ],
    );
    assert.ok(
      hareket.indexOf("devir:haber") < hareket.indexOf("donus:kredi"),
      "ikinci görev ilkinin bitmesini bekledi",
    );
    assert.equal(sayac.model, 4);
    const lojistik = k.agentlar.find((x) => x.id === "lojistik"),
      l = iz();
    await agentCalistir({
      agent: lojistik,
      gorev: "x",
      agentlar: [],
      iz: l,
      sor: { onay: async () => ({ onay: false, not: "pahalı" }) },
      sayac,
    });
    assert.deepEqual(l.ogeler.find((x) => x.ad === "siparis_ac").sonuc, { reddedildi: true, not: "pahalı" });
    const akis = {
      adimlar: [
        { id: "1", tur: "metin", ad: "İlk", metin: "gelen: {{girdi}}" },
        {
          id: "2",
          tur: "kosul",
          ad: "İyi mi?",
          kosul_turu: "yapay_zeka",
          deger: "İyi mi?",
          evet: [{ id: "3", tur: "metin", ad: "E", metin: "E {{İlk}}" }],
          hayir: [
            { id: "4", tur: "onay", ad: "Sor", metin: "?" },
            { id: "5", tur: "metin", ad: "H", metin: "H {{onceki}}" },
          ],
        },
      ],
    };
    const kos = (girdi, onay) => {
      const d = {};
      return akisCalistir({
        akis,
        girdi,
        agentlar: k.agentlar,
        adimDurumu: (i, x) => (d[i] = { ...d[i], ...x }),
        izAl: iz,
        sor: { onay: async () => ({ onay }) },
        sayac,
      }).then((x) => ({ ...x, d }));
    };
    assert.equal((await kos("güzel", true)).metin, "E gelen: güzel");
    assert.equal((await kos("kötü", true)).metin, "H gelen: kötü");
    const red = await kos("kötü", false);
    assert.equal(red.durum, "red");
    assert.equal(red.d[5], undefined);
  } finally {
    globalThis.fetch = asilFetch;
    o.kapat();
  }
});

test("otomatik yönlendirme yalnızca listedeki kimliği kabul eder", async () => {
  const { hedefSec } = await import("../platform/motor.js"),
    adaylar = [
      { id: "asistan", ad: "A" },
      { id: "ik", ad: "İK" },
      { id: "lojistik", ad: "L" },
    ];
  const cevap = (content) =>
    (globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content } }] })));
  try {
    cevap("lojistik");
    assert.equal((await hedefSec("palet", adaylar)).id, "lojistik");
    cevap("Hedef: ik.");
    assert.equal((await hedefSec("izin", adaylar)).id, "ik");
    cevap("bilmiyorum");
    assert.equal(await hedefSec("?", adaylar), null);
  } finally {
    globalThis.fetch = asilFetch;
  }
});

test("arayüz dosyaları sunucunun listesiyle ve ikonlarla tutarlı", async () => {
  const kok = new URL("../", import.meta.url),
    { YOLLAR } = await import("../platform/ikonlar.js");
  assert.deepEqual(
    (await readdir(new URL("platform/", kok), { withFileTypes: true }))
      .filter((x) => x.isFile())
      .map((x) => "platform/" + x.name)
      .filter((x) => !DOSYALAR.has(x)),
    [],
  );
  for (const i of IKONLAR) assert.ok(YOLLAR[i], i);
  const { IKON_RENK, ARAC_IKON } = await import("../platform/ikonlar.js");
  for (const i of [...IKONLAR, ...Object.values(ARAC_IKON)]) assert.ok(IKON_RENK[i], "renk: " + i);
  for (const t of KUTUPHANE_ADLARI) assert.ok(ARAC_IKON[t], "araç simgesi: " + t);
  for (const d of (await readdir(new URL("platform/", kok))).filter((x) => x.endsWith(".js"))) {
    const m = await readFile(new URL("platform/" + d, kok), "utf8");
    assert.doesNotMatch(m, /innerHTML|insertAdjacentHTML|outerHTML|\beval\(|document\.write/, d);
  }
});

test("kod tarafı: kütüphane aracı MCP üzerinden çalışır, kişisel anahtar modeli de açar", async () => {
  const o = await kur({ KISI_ISTEK: "2" });
  try {
    const a = new Kisi(o.adres),
      dis = new Kisi(o.adres);
    await a.kaydol("kodcu");
    const yetki = { authorization: "Bearer " + (await a.git("api/mcp-anahtar", "POST", {})).j.anahtar };
    const cagir = async (name, args) =>
      JSON.parse(
        (
          await dis.git(
            "mcp",
            "POST",
            { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
            yetki,
          )
        ).j.result.content[0].text,
      );
    const t = await cagir("ayrinti_oku", { tur: "arac", id: "fiyat_hesapla" });
    assert.deepEqual(
      [t.zorunlu, t.tur, t.onay, Object.keys(t.parametreler)],
      [["km", "palet"], "arac", false, ["km", "palet", "sogutmali", "indirim_orani"]],
    );
    const once = (await a.git("api/ben")).j.surum;
    assert.deepEqual(await cagir("arac_calistir", { arac: "fiyat_hesapla", bilgiler: { km: 450, palet: 8 } }), {
      tutar_tl: 9420,
    });
    assert.deepEqual(
      await cagir("arac_calistir", { arac: "bilgi_ara", bilgiler: { kelime: "salon" }, bilgi_notu: "Salon 5. katta" }),
      { satirlar: ["Salon 5. katta"] },
    );
    assert.match((await cagir("arac_calistir", { arac: "fiyat_hesapla", bilgiler: { km: 1 } })).hata, /palet/);
    assert.match((await cagir("arac_calistir", { arac: "soru_sor", bilgiler: { soru: "x" } })).hata, /insana/);
    assert.match((await cagir("arac_calistir", { arac: "__proto__" })).hata, /kütüphanede yok/);
    for (const { ad } of KUTUPHANE)
      for (const b of [{}, { km: {}, palet: [], islem: "1/0", firma: null, kelime: 5 }])
        assert.equal(typeof (await cagir("arac_calistir", { arac: ad, bilgiler: b })), "object", ad);
    assert.equal((await a.git("api/ben")).j.surum, once, "araç çalıştırmak alanı değiştirmez");
    const sor = (b) => dis.git("v1/chat/completions", "POST", { messages: [{ role: "user", content: "selam" }] }, b);
    assert.equal((await sor({ authorization: "Bearer itu_uydurma_anahtar_000000000000" })).durum, 401);
    assert.equal((await sor(yetki)).durum, 200);
    assert.equal((await a.git("api/ben")).j.istek, 1);
    assert.equal((await sor(yetki)).durum, 200);
    assert.equal((await sor(yetki)).durum, 403);
    const py = await asilFetch(o.adres + "/kod/agent_python.py");
    assert.equal(py.status, 200);
    assert.match(py.headers.get("content-type"), /text\/plain/);
  } finally {
    o.kapat();
  }
});
