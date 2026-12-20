/* Hesaplar ve kişisel kayıtlar. Her kişi ayrı bir JSON dosyasıdır; klasör verilmezse yalnızca bellekte tutulur. */
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import { promisify } from "node:util";

const tureti = promisify(scrypt);
export const ozet = (s) => createHash("sha256").update(String(s)).digest("base64url");
export const esit = (a, b) =>
  timingSafeEqual(createHash("sha256").update(String(a)).digest(), createHash("sha256").update(String(b)).digest());
export const rastgele = (n = 24) => randomBytes(n).toString("base64url");
const sade = (ad) => String(ad).trim().toLocaleLowerCase("tr");

export async function parolaKur(parola) {
  const tuz = rastgele(16);
  return { tuz, ozet: (await tureti(String(parola), tuz, 32)).toString("base64url") };
}
export async function parolaDogru(kayit, parola) {
  return esit((await tureti(String(parola), kayit.tuz, 32)).toString("base64url"), kayit.ozet);
}

export async function depoAc(klasor) {
  const kisiler = new Map(),
    oturumlar = new Map(),
    anahtarlar = new Map(),
    bekleyen = new Map();
  let ortak = { vitrin: [], duyuru: null, duraklat: false, kullanilan: 0 };
  if (klasor) {
    await mkdir(klasor, { recursive: true });
    for (const ad of await readdir(klasor)) {
      if (!/^(u-[\w-]+|ortak)\.json$/.test(ad)) continue;
      try {
        const j = JSON.parse(await readFile(join(klasor, ad), "utf8"));
        if (ad === "ortak.json") {
          ortak = { ...ortak, ...j };
          continue;
        }
        kisiler.set(sade(j.ad), j);
        for (const o of j.oturumlar) oturumlar.set(o, j);
        if (j.mcpOzet) anahtarlar.set(j.mcpOzet, j);
      } catch (e) {
        console.error("Okunamayan kayıt atlandı:", ad, e.message);
      }
    }
  }
  const yol = (k) => join(klasor, k === ortak ? "ortak.json" : `u-${ozet(sade(k.ad)).slice(0, 24)}.json`);
  let zincir = Promise.resolve();
  async function yaz(k) {
    bekleyen.delete(k);
    const y = yol(k),
      metin = JSON.stringify(k);
    try {
      await writeFile(y + ".yeni", metin, { mode: 0o600 });
      await rename(y + ".yeni", y);
    } catch (e) {
      console.error("Kayıt yazılamadı:", e.message);
      kaydet(k, 5000);
    }
  }
  /* Art arda gelen değişiklikler tek yazmada toplanır. */
  function kaydet(k, ms = 800) {
    if (!klasor || bekleyen.has(k)) return;
    const z = setTimeout(() => {
      zincir = zincir.then(() => yaz(k));
    }, ms);
    z.unref?.();
    bekleyen.set(k, z);
  }
  async function bosalt() {
    const l = [...bekleyen.keys()];
    for (const k of l) clearTimeout(bekleyen.get(k));
    await zincir;
    for (const k of l) await yaz(k);
  }

  return {
    kisiler,
    get ortak() {
      return ortak;
    },
    kaydet,
    bosalt,
    ortagiKaydet: () => kaydet(ortak),
    bul: (ad) => kisiler.get(sade(ad)),
    ekle(k) {
      kisiler.set(sade(k.ad), k);
      kaydet(k);
      return k;
    },
    oturumAc(k) {
      const t = rastgele(),
        o = ozet(t);
      k.oturumlar.push(o);
      while (k.oturumlar.length > 6) oturumlar.delete(k.oturumlar.shift());
      oturumlar.set(o, k);
      kaydet(k);
      return t;
    },
    oturumdan: (t) => (t ? oturumlar.get(ozet(t)) : undefined),
    oturumKapat(k, t) {
      const o = ozet(t);
      k.oturumlar = k.oturumlar.filter((x) => x !== o);
      oturumlar.delete(o);
      kaydet(k);
    },
    oturumlariKapat(k) {
      k.oturumlar.forEach((o) => oturumlar.delete(o));
      k.oturumlar = [];
      kaydet(k);
    },
    anahtarVer(k) {
      if (k.mcpOzet) anahtarlar.delete(k.mcpOzet);
      const t = "itu_" + rastgele();
      k.mcpOzet = ozet(t);
      anahtarlar.set(k.mcpOzet, k);
      kaydet(k);
      return t;
    },
    anahtardan: (t) => (t ? anahtarlar.get(ozet(t)) : undefined),
  };
}
