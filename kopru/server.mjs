/* Workshop köprüsü: Agent Stüdyosu'nu sunar ve model isteklerini Foundry'ye iletir.
   Foundry anahtarı yalnızca bu sunucudadır; katılımcı oda kodunu kullanır.
   Bağımlılık yok: node kopru/server.mjs */
import http from "node:http";
import https from "node:https";
import { readFile } from "node:fs/promises";
import { createHash, timingSafeEqual } from "node:crypto";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..");
const DOSYALAR = new Set(["index.html", "style.css", "app.js", "agent.js", "vakalar.js"]);
const TUR = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const MAKS_GOVDE = 200_000;

export function ayarOku(env) {
  const gerekli = ["FOUNDRY_ADRES", "FOUNDRY_ANAHTAR", "FOUNDRY_MODEL", "ODA_KODU", "BITIS"];
  const eksik = gerekli.filter((k) => !env[k]);
  if (eksik.length) throw new Error("Eksik ayar: " + eksik.join(", "));
  const bitis = Date.parse(env.BITIS);
  if (Number.isNaN(bitis)) throw new Error("BITIS okunamadı. Örnek: 2026-12-24T21:00:00+03:00");
  if (!/^[A-Za-z0-9-]{6,40}$/.test(env.ODA_KODU)) throw new Error("ODA_KODU 6-40 karakter olmalı; yalnızca İngilizce harf, rakam ve tire.");
  const sayi = (ad, v) => { const n = env[ad] === undefined ? v : Number(env[ad]); if (!Number.isInteger(n) || n < 1) throw new Error(ad + " pozitif tam sayı olmalı."); return n; };
  return {
    adres: env.FOUNDRY_ADRES.replace(/\/+$/, "").replace(/\/openai\/v1$/, "") + "/openai/v1/chat/completions",
    anahtar: env.FOUNDRY_ANAHTAR, model: env.FOUNDRY_MODEL, kod: env.ODA_KODU, bitis,
    toplam: sayi("TOPLAM_ISTEK", 6000), dakika: sayi("DAKIKA_ISTEK", 1400), token: sayi("CEVAP_TOKEN", 3000),
  };
}

/* Neden fetch değil: Node 26'nın fetch'i aynı adrese giden istekleri tek HTTP/2 bağlantısında sıraya koyuyor,
   salon kalabalıkken herkes birbirini bekliyor. Burada eşzamanlı her istek kendi bağlantısını kullanır. */
const BAGLANTI = { keepAlive: true, maxSockets: 256 };
const YOL = { "http:": [http, new http.Agent(BAGLANTI)], "https:": [https, new https.Agent(BAGLANTI)] };
function modeleGonder(adres, { headers, body, signal }, ikinci = false) {
  const [modul, agent] = YOL[new URL(adres).protocol];
  return new Promise((tamam, olmadi) => {
    const r = modul.request(adres, { method: "POST", agent, signal, headers: { ...headers, "content-length": Buffer.byteLength(body) } }, (c) => {
      const parcalar = [];
      c.on("data", (p) => parcalar.push(p)); c.on("error", olmadi);
      c.on("end", () => tamam({ durum: c.statusCode, bekle: c.headers["retry-after"], metin: Buffer.concat(parcalar).toString("utf8") }));
    });
    // Boşta beklerken karşı tarafın kapattığı bağlantıya denk gelirse bir kez yeniden dener.
    r.on("error", (e) => (r.reusedSocket && e.code === "ECONNRESET" && !ikinci ? tamam(modeleGonder(adres, { headers, body, signal }, true)) : olmadi(e)));
    r.end(body);
  });
}

export function sunucuKur(ayar, { simdi = Date.now } = {}) {
  let toplam = 0, pencere = [];
  const ozet = (s) => createHash("sha256").update(s).digest();
  const kodDogru = (b) => timingSafeEqual(ozet(String(b || "").replace(/^Bearer\s+/i, "").trim().toUpperCase()), ozet(ayar.kod.toUpperCase()));

  const cevap = (res, durum, govde, ek = {}) => { res.writeHead(durum, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...ek }); res.end(JSON.stringify(govde)); };
  const hata = (res, durum, mesaj, ek) => cevap(res, durum, { error: { message: mesaj } }, ek);

  async function govdeOku(req) {
    const parcalar = []; let boy = 0;
    for await (const p of req) { boy += p.length; if (boy > MAKS_GOVDE) return null; parcalar.push(p); }
    return Buffer.concat(parcalar).toString("utf8");
  }

  async function sohbet(req, res) {
    if (!kodDogru(req.headers.authorization)) return hata(res, 401, "Oda kodu yanlış.");
    const t = simdi();
    if (t > ayar.bitis) return hata(res, 403, "Workshop modeli kapandı.");
    const ham = await govdeOku(req);
    if (ham === null) return hata(res, 413, "İstek çok uzun.", { connection: "close" });
    let g; try { g = JSON.parse(ham); } catch { return hata(res, 400, "İstek okunamadı."); }
    if (!g || !Array.isArray(g.messages) || !g.messages.length || g.messages.length > 80) return hata(res, 400, "Mesaj listesi geçersiz.");
    if (toplam >= ayar.toplam) return hata(res, 403, "Workshop için ayrılan istek sayısı doldu.");
    pencere = pencere.filter((x) => t - x < 60_000);
    if (pencere.length >= ayar.dakika) return hata(res, 429, "Model yoğun.", { "retry-after": String(Math.max(1, Math.ceil((60_000 - (t - pencere[0])) / 1000))) });
    pencere.push(t); toplam++;

    // Yalnızca gereken alanlar iletilir: model ve cevap uzunluğu istemciden seçilemez.
    const giden = { model: ayar.model, messages: g.messages, max_completion_tokens: ayar.token };
    if (Array.isArray(g.tools) && g.tools.length) giden.tools = g.tools.slice(0, 20);
    let y;
    try { y = await modeleGonder(ayar.adres, { headers: { "content-type": "application/json", "api-key": ayar.anahtar }, body: JSON.stringify(giden), signal: AbortSignal.timeout(90_000) }); }
    catch { return hata(res, 504, "Model zamanında cevap vermedi."); }
    if (y.durum === 429) return hata(res, 429, "Model yoğun.", { "retry-after": y.bekle || "15" });
    if (y.durum === 400 && y.metin.includes('"content_filter"')) return hata(res, 422, "Güvenlik filtresi bu isteği durdurdu.");
    if (y.durum !== 200) { console.error("Foundry hatası", y.durum, y.metin.slice(0, 500)); return hata(res, y.durum === 400 ? 400 : 502, y.durum === 400 ? "Model bu isteği kabul etmedi." : "Modele ulaşılamadı."); }
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); res.end(y.metin);
  }

  return http.createServer(async (req, res) => {
    try {
      const yol = new URL(req.url, "http://x").pathname;
      if (yol === "/v1/chat/completions" && req.method === "POST") return await sohbet(req, res);
      if (yol === "/v1/durum" && req.method === "GET") return cevap(res, 200, { workshop: true, acik: simdi() <= ayar.bitis && toplam < ayar.toplam, kullanilan: toplam });
      const ad = yol === "/" ? "index.html" : yol.slice(1);
      if (req.method !== "GET" || !DOSYALAR.has(ad)) return hata(res, 404, "Bulunamadı.");
      const icerik = await readFile(join(KOK, ad));
      res.writeHead(200, { "content-type": TUR[extname(ad)] + "; charset=utf-8", "cache-control": "no-cache", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" }); res.end(icerik);
    } catch (e) { console.error(e); if (!res.headersSent) hata(res, 500, "Sunucu hatası."); else res.end(); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ayar = ayarOku(process.env), port = Number(process.env.PORT || 8080);
  sunucuKur(ayar).listen(port, () => console.log(`Köprü ${port} portunda. Kapanış: ${new Date(ayar.bitis).toLocaleString("tr-TR")}. En fazla ${ayar.toplam} istek.`));
}
