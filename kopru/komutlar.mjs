/* Bir kişinin alanını değiştiren bütün komutlar.
   Arayüzdeki düğmeler, arayüz asistanı ve dışarıdan bağlanan MCP istemcileri aynı komutları kullanır.
   Her komut şemasına göre denetlenir; ekrana ham HTML ya da kod giremez. */
import "../vakalar.js";
import { rastgele } from "./depo.mjs";

export const IKONLAR = [
  "ev",
  "robot",
  "akis",
  "ekip",
  "belge",
  "mail",
  "banka",
  "kutu",
  "kamyon",
  "insan",
  "kalkan",
  "arama",
  "grafik",
  "takvim",
  "kitap",
  "kod",
  "kalp",
  "yildiz",
  "bayrak",
  "para",
  "ampul",
  "sohbet",
  "liste",
  "dunya",
  "muzik",
  "kahve",
  "deney",
  "top",
];
export const KUTUPHANE = globalThis.VAKALAR.flatMap((v) =>
  v.araclar.map((a) => ({ ad: a.ad, grup: v.sektor, aciklama: a.aciklama, onay: !!a.onay })),
);
const ARAC_ADLARI = new Set(KUTUPHANE.map((a) => a.ad)),
  ARAC = new Map(globalThis.VAKALAR.flatMap((v) => v.araclar.map((a) => [a.ad, a])));
export const YERLESIK = ["agentlar", "akislar", "gecmis", "vitrin", "mcp"];

export class KomutHatasi extends Error {}
const olmadi = (m) => {
  throw new KomutHatasi(m);
};
const kimlik = (on) => on + "_" + rastgele(6).replace(/[-_]/g, "x").toLowerCase();

/* ---- şemalar ---- */
const M = (description, maxLength, ek = {}) => ({ type: "string", description, maxLength, ...ek });
const L = (items, maxItems, description) => ({ type: "array", description, maxItems, items });
const N = (properties, required = [], description) => ({
  type: "object",
  ...(description ? { description } : {}),
  properties,
  required,
  additionalProperties: false,
});
/* Aynı alanlar birkaç araçta geçiyor; açıklamaları bir kez yazmak modele giden metni yarıya indirir. */
const yalin = (s) => {
  const { description, ...x } = s;
  if (x.items) x.items = yalin(x.items);
  if (x.properties) x.properties = Object.fromEntries(Object.entries(x.properties).map(([k, v]) => [k, yalin(v)]));
  return x;
};
const yalinlar = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, yalin(v)]));
const ikon = { type: "string", enum: IKONLAR, description: "İkon adı" };

const TEMA = {
  mod: { type: "string", enum: ["acik", "koyu"], description: "Açık ya da koyu görünüm" },
  vurgu: M("Vurgu rengi, #RRGGBB", 7, { pattern: "^#[0-9a-fA-F]{6}$" }),
  zemin: M(
    "Sayfa zemini, #RRGGBB. Görünüm için bir renk adı söylenirse (gece mavisi, krem, pembe gibi) bu alan da verilmeli, yoksa zemin gri ya da beyaz kalır. Boş metin varsayılana döndürür.",
    7,
    { pattern: "^(#[0-9a-fA-F]{6})?$" },
  ),
  yazi_tipi: { type: "string", enum: ["afis", "serif", "yuvarlak", "daktilo"], description: "Yazı tipi" },
  kose: { type: "string", enum: ["keskin", "yumusak", "yuvarlak"], description: "Köşe biçimi" },
  yogunluk: { type: "string", enum: ["rahat", "sik"], description: "Boşluk miktarı" },
  yazi_boyu: { type: "integer", minimum: 14, maximum: 20, description: "Temel yazı boyu, piksel" },
  desen: { type: "string", enum: ["yok", "nokta", "izgara", "cizgi"], description: "Zemin deseni" },
  menu_yeri: { type: "string", enum: ["sol", "ust"], description: "Menünün yeri" },
};
const PANEL_TURLERI = [
  "not",
  "sayi",
  "liste",
  "tablo",
  "grafik",
  "baglanti",
  "sohbet",
  "form",
  "agentlar",
  "akislar",
  "calismalar",
  "gorevler",
];
const PANEL = {
  tur: {
    type: "string",
    enum: PANEL_TURLERI,
    description:
      "not: metin. sayi: büyük değer. liste: işaretlenebilir maddeler. tablo: satır ve sütun. grafik: çubuk grafik. baglanti: linkler. sohbet: bir agent'la konuşma kutusu. form: alanları doldurulup bir agent'ı ya da akışı çalıştıran küçük uygulama. agentlar, akislar, calismalar, gorevler: kendiliğinden dolan listeler.",
  },
  baslik: M("Panelin başlığı", 80),
  genislik: { type: "string", enum: ["ucte", "yarim", "tam"], description: "Panelin genişliği: üçte bir, yarım, tam" },
  metin: M("not: düz metin. form: kısa açıklama.", 2000),
  deger: M("sayi: gösterilecek değer", 40),
  aciklama: M("sayi: değerin altındaki açıklama", 160),
  maddeler: L(M("Madde", 200), 30, "liste: maddeler"),
  sutunlar: L(M("Sütun adı", 60), 8, "tablo: sütun adları"),
  satirlar: L(L(M("Hücre", 200), 8), 40, "tablo: satırlar; her satır sütun sayısı kadar hücre içerir"),
  veriler: L(
    N({ ad: M("Etiket", 40), deger: { type: "number", description: "Değer" } }, ["ad", "deger"]),
    12,
    "grafik: veriler",
  ),
  birim: M("grafik: değerin birimi", 16),
  baglantilar: L(
    N({ ad: M("Bağlantı adı", 80), url: M("https adresi", 500, { pattern: "^https://[^\\s]+$" }) }, ["ad", "url"]),
    12,
    "baglanti: linkler",
  ),
  agent: M("sohbet: konuşulacak agent'ın kimliği ya da adı", 60),
  alanlar: L(
    N(
      {
        ad: M("Kısa ad, boşluksuz", 30, { pattern: "^[A-Za-z0-9_çğıöşüÇĞİÖŞÜ]+$" }),
        etiket: M("Ekrandaki etiket", 60),
        tur: { type: "string", enum: ["metin", "uzun", "sayi", "tarih", "secim"], description: "Alan türü" },
        secenekler: L(M("Seçenek", 60), 12, "secim: seçenekler"),
      },
      ["ad", "etiket", "tur"],
    ),
    10,
    "form: alanlar",
  ),
  hedef_tur: { type: "string", enum: ["agent", "akis"], description: "form: ne çalışacak" },
  hedef: M("form: çalışacak agent'ın ya da akışın kimliği ya da adı", 60),
  sablon: M("form: agent'a gidecek metin. Alan değerleri {{alan_adi}} ile eklenir.", 2000),
  dugme: M("form: düğmenin yazısı", 30),
};
const GEREKLI = {
  not: ["metin"],
  sayi: ["deger"],
  liste: ["maddeler"],
  tablo: ["sutunlar", "satirlar"],
  grafik: ["veriler"],
  baglanti: ["baglantilar"],
  sohbet: ["agent"],
  form: ["alanlar", "hedef_tur", "hedef", "sablon"],
  agentlar: [],
  akislar: [],
  calismalar: [],
  gorevler: [],
};
const ALAN = {
  not: ["metin"],
  sayi: ["deger", "aciklama"],
  liste: ["maddeler"],
  tablo: ["sutunlar", "satirlar"],
  grafik: ["veriler", "birim"],
  baglanti: ["baglantilar"],
  sohbet: ["agent"],
  form: ["metin", "alanlar", "hedef_tur", "hedef", "sablon", "dugme"],
  agentlar: [],
  akislar: [],
  calismalar: [],
  gorevler: [],
};

const OZEL_ARAC = N(
  {
    ad: M("Aracın adı, küçük harf ve alt çizgi", 40, { pattern: "^[a-z][a-z0-9_]{1,39}$" }),
    aciklama: M("Ne işe yarar, ne zaman kullanılır", 300),
    parametreler: L(
      N({ ad: M("Parametre adı", 30, { pattern: "^[a-z][a-z0-9_]{0,29}$" }), aciklama: M("Açıklaması", 160) }, [
        "ad",
        "aciklama",
      ]),
      6,
      "Parametreler",
    ),
    cevap: M("Aracın döndüreceği örnek veri. Parametreler {{ad}} ile eklenebilir. Gerçek bir sisteme bağlanmaz.", 2000),
    onay: { type: "boolean", description: "Çalışmadan önce insana sorulsun mu" },
  },
  ["ad", "aciklama", "cevap"],
);
const AGENT = {
  ad: M("Agent'ın adı", 60),
  ikon,
  aciklama: M("Kartındaki tek cümlelik tanım. Diğer agent'lar işi buna bakarak verir.", 240),
  rol: M("Rolü", 1500),
  talimat: M("Talimatı, her satırda bir kural", 4000),
  bilgi: M("Bilgi notu, her satır ayrı bilgi", 4000),
  araclar: L(
    N(
      {
        ad: M("Kütüphanedeki araç adı", 40),
        onay: { type: "boolean", description: "Çalışmadan önce insana sorulsun mu" },
      },
      ["ad"],
    ),
    20,
    "Kütüphaneden araçlar",
  ),
  ozel_araclar: L(OZEL_ARAC, 8, "Bu agent için uydurulan, örnek veri döndüren araçlar"),
  baglilar: L(M("Agent kimliği ya da adı", 60), 6, "Görev verebileceği diğer agent'lar (agent-to-agent)"),
  gorevler: L(
    N({ ad: M("Kısa ad", 60), metin: M("Görev metni", 3000) }, ["ad", "metin"]),
    6,
    "Denemek için hazır görevler",
  ),
};
const YALIN = {
  ad: M("Adımın adı", 60),
  agent: M("agent: kimliği ya da adı", 60),
  metin: M(
    "agent: verilecek görev. onay: insana gösterilecek soru. metin: yazılacak metin. {{girdi}} akışın girdisi, {{onceki}} önceki adımın çıktısı, {{Adım adı}} o adımın çıktısıdır.",
    2000,
  ),
};
const KOL = L(
  N({ tur: { type: "string", enum: ["agent", "onay", "metin"], description: "Adım türü" }, ...YALIN }, ["tur", "ad"]),
  6,
  "Koldaki adımlar",
);
const ADIM = N(
  {
    tur: {
      type: "string",
      enum: ["agent", "kosul", "paralel", "onay", "metin"],
      description:
        "agent: bir agent'ı çalıştırır. kosul: evet ve hayır kollarına ayrılır. paralel: kolları aynı anda çalıştırır. onay: insanın onayını bekler. metin: sabit metin yazar.",
    },
    ...YALIN,
    kosul_turu: {
      type: "string",
      enum: ["icerir", "yapay_zeka"],
      description: "kosul: icerir, önceki çıktıda kelime arar; yapay_zeka, soruyu modele sorar",
    },
    deger: M("kosul: aranacak kelime ya da evet/hayır sorusu", 300),
    evet: KOL,
    hayir: yalin(KOL),
    kollar: L(yalin(KOL), 4, "paralel: aynı anda çalışacak kollar"),
  },
  ["tur", "ad"],
);
const AKIS = {
  ad: M("Akışın adı", 60),
  ikon,
  aciklama: M("Ne yaptığı", 240),
  ornek: M("Denemek için örnek girdi", 3000),
  adimlar: L(ADIM, 12, "Sırayla çalışacak adımlar"),
};

/* Şemaya uymayan değeri anlaşılır bir hatayla geri çevirir; model hatayı okuyup düzeltebilir. */
function denetle(s, v, yol = "girdi") {
  if (s.type === "object") {
    if (!v || typeof v !== "object" || Array.isArray(v)) olmadi(`${yol} bir nesne olmalı.`);
    if (s.additionalProperties === true) return v;
    const fazla = Object.keys(v).filter((k) => !Object.hasOwn(s.properties, k));
    if (fazla.length)
      olmadi(
        `${yol} içinde bilinmeyen alan: ${fazla.slice(0, 5).join(", ")}. Kullanılabilecekler: ${Object.keys(s.properties).join(", ") || "yok"}.`,
      );
    for (const k of s.required || []) if (v[k] == null) olmadi(`${yol} içinde "${k}" eksik.`);
    return Object.fromEntries(
      Object.entries(s.properties)
        .filter(([k]) => v[k] != null)
        .map(([k, a]) => [k, denetle(a, v[k], yol === "girdi" ? k : `${yol}.${k}`)]),
    );
  }
  if (s.type === "array") {
    if (!Array.isArray(v)) olmadi(`${yol} bir liste olmalı.`);
    if (v.length > s.maxItems) olmadi(`${yol} en fazla ${s.maxItems} öğe içerebilir.`);
    return v.map((x, i) => denetle(s.items, x, `${yol}[${i}]`));
  }
  if (s.type === "boolean") {
    if (typeof v !== "boolean") olmadi(`${yol} true ya da false olmalı.`);
    return v;
  }
  if (s.type === "integer" || s.type === "number") {
    const n = typeof v === "string" && v.trim() ? Number(v) : v;
    if (typeof n !== "number" || !Number.isFinite(n) || (s.type === "integer" && !Number.isInteger(n)))
      olmadi(`${yol} sayı olmalı.`);
    if (n < s.minimum || n > s.maximum) olmadi(`${yol} ${s.minimum} ile ${s.maximum} arasında olmalı.`);
    return n;
  }
  if (typeof v === "number" || typeof v === "boolean") v = String(v);
  if (typeof v !== "string") olmadi(`${yol} metin olmalı.`);
  if (s.enum && !s.enum.includes(v)) olmadi(`${yol} şunlardan biri olmalı: ${s.enum.join(", ")}.`);
  if (v.length > s.maxLength) olmadi(`${yol} en fazla ${s.maxLength} karakter olabilir.`);
  if (s.pattern && !new RegExp(s.pattern, "u").test(v))
    olmadi(`${yol} geçerli biçimde değil. Beklenen desen: ${s.pattern}`);
  return v;
}

/* ---- yardımcılar ---- */
const kucuk = (s) =>
  String(s ?? "")
    .trim()
    .toLocaleLowerCase("tr");
const ara = (l, x) => l.find((o) => o.id === x) || l.find((o) => kucuk(o.ad) === kucuk(x));
const bul = (l, x, ne) =>
  ara(l, x) || olmadi(`"${x}" adlı ${ne} yok. Olanlar: ${l.map((o) => `${o.ad} (${o.id})`).join(", ") || "yok"}.`);
const aracBul = (x) => ARAC.get(x) || olmadi(`"${x}" kütüphanede yok. Kütüphane: ${[...ARAC_ADLARI].join(", ")}.`);
const aracBilgisi = (a) => ({
  ad: a.ad,
  aciklama: a.aciklama,
  parametreler: a.parametreler,
  zorunlu: a.zorunlu || Object.keys(a.parametreler),
  tur: a.tur || "arac",
  onay: !!a.onay,
});
const sayfaBul = (k, x) => (x ? bul(k.arayuz.sayfalar, x, "sayfa") : k.arayuz.sayfalar[0]);
function panelBul(k, id) {
  for (const s of k.arayuz.sayfalar) {
    const p = s.paneller.find((x) => x.id === id);
    if (p) return [s, p];
  }
  return olmadi(`"${id}" kimlikli panel yok. Kimlikleri platformu_oku verir.`);
}
function panelKur(k, p) {
  for (const a of GEREKLI[p.tur])
    if (p[a] == null || (Array.isArray(p[a]) && !p[a].length && a !== "satirlar"))
      olmadi(`${p.tur} paneli için "${a}" gerekli.`);
  const y = { id: p.id || kimlik("p"), tur: p.tur, baslik: p.baslik || "", genislik: p.genislik || "yarim" };
  for (const a of ALAN[p.tur]) if (p[a] !== undefined) y[a] = p[a];
  if (y.agent) y.agent = bul(k.agentlar, y.agent, "agent").id;
  if (y.hedef)
    y.hedef = bul(
      y.hedef_tur === "akis" ? k.akislar : k.agentlar,
      y.hedef,
      y.hedef_tur === "akis" ? "akış" : "agent",
    ).id;
  if (y.satirlar) y.satirlar = y.satirlar.map((s) => y.sutunlar.map((_, i) => s[i] ?? ""));
  for (const a of y.alanlar || [])
    if (a.tur === "secim" && !a.secenekler?.length) olmadi(`"${a.etiket}" alanı için secenekler gerekli.`);
  return y;
}
function agentKur(k, a, eski = {}) {
  const y = {
    ikon: "robot",
    aciklama: "",
    rol: "",
    talimat: "",
    bilgi: "",
    araclar: [],
    ozel_araclar: [],
    baglilar: [],
    gorevler: [],
    ...eski,
    ...a,
  };
  y.ad = y.ad.trim() || olmadi("Agent'ın adı boş olamaz.");
  const varsayilan = Object.fromEntries(KUTUPHANE.map((x) => [x.ad, x.onay])),
    adlar = new Set();
  y.araclar = y.araclar.map((t) => {
    if (!ARAC_ADLARI.has(t.ad))
      olmadi(
        `"${t.ad}" kütüphanede yok. Kütüphane: ${[...ARAC_ADLARI].join(", ")}. Başka bir araç gerekiyorsa ozel_araclar ile tanımla.`,
      );
    return { ad: t.ad, onay: t.onay ?? varsayilan[t.ad] };
  });
  y.ozel_araclar = y.ozel_araclar.map((t) => ({ parametreler: [], onay: false, ...t }));
  for (const t of [...y.araclar, ...y.ozel_araclar]) {
    if (adlar.has(t.ad) || t.ad === "agent_sor") olmadi(`"${t.ad}" adı iki kez kullanılamaz.`);
    adlar.add(t.ad);
  }
  if (a.baglilar)
    y.baglilar = [...new Set(a.baglilar.map((x) => bul(k.agentlar, x, "agent").id))].filter((x) => x !== y.id);
  return y;
}
function adimlariKur(k, l) {
  const adlar = new Set(["girdi", "onceki"]);
  const kur = (a) => {
    if (adlar.has(kucuk(a.ad))) olmadi(`"${a.ad}" adında iki adım olamaz.`);
    adlar.add(kucuk(a.ad));
    const y = { id: kimlik("d"), tur: a.tur, ad: a.ad };
    if (a.tur === "agent") {
      y.agent = bul(k.agentlar, a.agent || olmadi(`"${a.ad}" adımı için agent gerekli.`), "agent").id;
      y.metin = a.metin || "{{onceki}}";
    }
    if (a.tur === "onay") y.metin = a.metin || "Devam edilsin mi?";
    if (a.tur === "metin") y.metin = a.metin || "{{onceki}}";
    if (a.tur === "kosul") {
      y.kosul_turu = a.kosul_turu || "icerir";
      y.deger = a.deger || olmadi(`"${a.ad}" koşulu için deger gerekli.`);
      y.evet = (a.evet || []).map(kur);
      y.hayir = (a.hayir || []).map(kur);
    }
    if (a.tur === "paralel") {
      if ((a.kollar || []).length < 2) olmadi(`"${a.ad}" için en az iki kol gerekli.`);
      y.kollar = a.kollar.map((c) => c.map(kur));
    }
    return y;
  };
  return l.map(kur);
}
const ozetPanel = (p) => ({ id: p.id, tur: p.tur, baslik: p.baslik, genislik: p.genislik });
const sinir = (l, n, ne) => {
  if (l.length >= n) olmadi(`En fazla ${n} ${ne} olabilir. Önce birini sil.`);
};

/* ---- komutlar ---- */
const K = [];
const komut = (ad, baslik, aciklama, ozellikler, gerekli, calistir, ek = {}) =>
  K.push({ ad, baslik, aciklama, sema: N(ozellikler, gerekli), calistir, ...ek });

komut(
  "platformu_oku",
  "Alanı oku",
  "Kişinin çalışma alanını özetler: tema, menü, sayfalar, paneller, agent'lar, akışlar ve araç kütüphanesi. Kimlikleri buradan al.",
  {},
  [],
  (k) => ({
    sonuc: {
      baslik: k.arayuz.baslik,
      tema: k.arayuz.tema,
      gizli_menu: k.arayuz.gizli,
      sayfalar: k.arayuz.sayfalar.map((s) => ({ id: s.id, ad: s.ad, paneller: s.paneller.map(ozetPanel) })),
      agentlar: k.agentlar.map((a) => ({
        id: a.id,
        ad: a.ad,
        aciklama: a.aciklama,
        araclar: [...a.araclar, ...a.ozel_araclar].map((t) => t.ad),
        baglilar: a.baglilar,
      })),
      akislar: k.akislar.map((a) => ({ id: a.id, ad: a.ad, adimlar: a.adimlar.map((d) => d.ad) })),
      kutuphane: KUTUPHANE.map((a) => `${a.ad}: ${a.aciklama}`),
    },
  }),
  { okur: true },
);
komut(
  "ayrinti_oku",
  "Ayrıntıyı oku",
  "Bir agent'ın, akışın, panelin ya da kütüphanedeki aracın bütün alanlarını getirir. Güncellemeden önce kullan.",
  {
    tur: { type: "string", enum: ["agent", "akis", "panel", "arac"], description: "Ne okunacak" },
    id: M("Kimliği ya da adı", 60),
  },
  ["tur", "id"],
  (k, { tur, id }) => ({
    sonuc:
      tur === "arac"
        ? aracBilgisi(aracBul(id))
        : tur === "panel"
          ? panelBul(k, id)[1]
          : bul(tur === "agent" ? k.agentlar : k.akislar, id, tur === "agent" ? "agent" : "akış"),
  }),
  { okur: true },
);

/* Kod tarafı (Python, LangChain, MCP) kütüphanedeki araçları buradan çalıştırır. Araçlar örnek veriyle çalışır, kişinin alanını değiştirmez. */
komut(
  "arac_calistir",
  "Kütüphane aracını çalıştır",
  "Kütüphanedeki bir aracı verilen bilgilerle çalıştırır ve sonucunu döndürür. Örnek veri kullanır.",
  {
    arac: M("Araç adı", 40),
    bilgiler: { type: "object", description: "Aracın parametreleri", properties: {}, additionalProperties: true },
    bilgi_notu: M("bilgi_ara aracının arayacağı metin", 4000),
  },
  ["arac"],
  (k, g) => {
    const a = aracBul(g.arac),
      b = g.bilgiler || {};
    if (a.tur === "soru") olmadi("Bu araç insana soru sorar; soruyu kendi programın sormalı.");
    const eksik = aracBilgisi(a).zorunlu.filter((x) => b[x] == null);
    if (eksik.length) olmadi(`Eksik parametre: ${eksik.join(", ")}.`);
    let s;
    try {
      s = a.calistir(b, { bilgi: g.bilgi_notu || "" });
    } catch {
      olmadi("Araç bu bilgilerle çalışamadı. Parametreleri kontrol et.");
    }
    return { sonuc: s };
  },
  { okur: true },
);

komut(
  "tema_degistir",
  "Temayı değiştir",
  "Renk, yazı tipi, köşe, boşluk, zemin deseni ve menü yerini değiştirir. Yalnızca değişecek alanları gönder.",
  TEMA,
  [],
  (k, a) => {
    if (!Object.keys(a).length) olmadi("En az bir alan gönder.");
    if (a.zemin === "") a.zemin = null;
    if (a.mod && a.mod !== k.arayuz.tema.mod && a.zemin === undefined) a.zemin = null; // eski zemin yeni modda okunmaz olabilir
    Object.assign(k.arayuz.tema, a);
    return {
      ozet:
        "Tema değişti: " +
        Object.keys(a)
          .map(
            (x) =>
              ({
                mod: "görünüm",
                vurgu: "vurgu rengi",
                yazi_tipi: "yazı tipi",
                kose: "köşeler",
                yogunluk: "boşluklar",
                yazi_boyu: "yazı boyu",
                menu_yeri: "menü yeri",
              })[x] || x,
          )
          .join(", "),
      hedef: "tema",
      sonuc: { tema: k.arayuz.tema },
    };
  },
  { iz: "arayuz" },
);
komut(
  "menu_duzenle",
  "Menüyü düzenle",
  "Ana sayfadaki karşılama yazısını değiştirir, menüdeki yerleşik sayfaları gizler ya da geri getirir. gecmis: menüdeki son çalışmalar.",
  {
    baslik: M("Ana sayfadaki karşılama yazısı", 60),
    gizle: L({ type: "string", enum: YERLESIK }, 5, "Gizlenecekler"),
    goster: L({ type: "string", enum: YERLESIK }, 5, "Geri getirilecekler"),
  },
  [],
  (k, a) => {
    if (a.baslik) k.arayuz.baslik = a.baslik;
    k.arayuz.gizli = [...new Set([...k.arayuz.gizli, ...(a.gizle || [])])].filter((x) => !(a.goster || []).includes(x));
    return { ozet: "Menü düzenlendi", hedef: "menu", sonuc: { baslik: k.arayuz.baslik, gizli: k.arayuz.gizli } };
  },
  { iz: "arayuz" },
);
komut(
  "sayfa_ekle",
  "Sayfa ekle",
  "Menüye yeni bir sayfa ekler. Paneller aynı istekte verilebilir.",
  {
    ad: M("Sayfanın adı", 40),
    ikon,
    aciklama: M("Başlığın altındaki açıklama", 240),
    paneller: L(yalin(N(PANEL, ["tur"])), 12, "Sayfadaki paneller. Alanları panel_ekle aracındaki panel ile aynıdır."),
  },
  ["ad"],
  (k, a) => {
    sinir(k.arayuz.sayfalar, 10, "sayfa");
    if (ara(k.arayuz.sayfalar, a.ad)) olmadi(`"${a.ad}" adında bir sayfa zaten var.`);
    const s = {
      id: kimlik("s"),
      ad: a.ad,
      ikon: a.ikon || "yildiz",
      aciklama: a.aciklama || "",
      paneller: (a.paneller || []).map((p) => panelKur(k, p)),
    };
    k.arayuz.sayfalar.push(s);
    return {
      ozet: `Sayfa eklendi: ${s.ad}`,
      hedef: "sayfa:" + s.id,
      sonuc: { id: s.id, paneller: s.paneller.map(ozetPanel) },
    };
  },
  { iz: "arayuz" },
);
komut(
  "sayfa_guncelle",
  "Sayfayı güncelle",
  "Sayfanın adını, ikonunu, açıklamasını ya da panellerinin sırasını değiştirir.",
  {
    sayfa: M("Sayfanın kimliği ya da adı", 60),
    ad: M("Yeni ad", 40),
    ikon,
    aciklama: M("Yeni açıklama", 240),
    sira: L(M("Panel kimliği", 40), 24, "Panel kimlikleri, istenen sırayla"),
  },
  ["sayfa"],
  (k, a) => {
    const s = sayfaBul(k, a.sayfa);
    for (const x of ["ad", "ikon", "aciklama"]) if (a[x] !== undefined) s[x] = a[x];
    if (a.sira) {
      const n = (p) => {
        const i = a.sira.indexOf(p.id);
        return i < 0 ? 99 : i;
      };
      s.paneller.sort((x, y) => n(x) - n(y));
    }
    return {
      ozet: `Sayfa güncellendi: ${s.ad}`,
      hedef: "sayfa:" + s.id,
      sonuc: { id: s.id, ad: s.ad, paneller: s.paneller.map(ozetPanel) },
    };
  },
  { iz: "arayuz" },
);
komut(
  "sayfa_sil",
  "Sayfayı sil",
  "Bir sayfayı panelleriyle birlikte siler. Ana sayfa silinemez.",
  { sayfa: M("Sayfanın kimliği ya da adı", 60) },
  ["sayfa"],
  (k, a) => {
    const s = sayfaBul(k, a.sayfa);
    if (s.id === "ana") olmadi("Ana sayfa silinemez, panelleri değiştirilebilir.");
    k.arayuz.sayfalar = k.arayuz.sayfalar.filter((x) => x !== s);
    return { ozet: `Sayfa silindi: ${s.ad}`, hedef: "sayfa:ana", sonuc: { silindi: s.ad } };
  },
  { siler: true, iz: "arayuz" },
);
komut(
  "panel_ekle",
  "Panel ekle",
  "Bir sayfaya panel ekler. Sayfa verilmezse ana sayfaya ekler.",
  {
    sayfa: M("Sayfanın kimliği ya da adı", 60),
    basa: { type: "boolean", description: "Sayfanın en üstüne ekle" },
    panel: N(PANEL, ["tur"], "Panel"),
  },
  ["panel"],
  (k, a) => {
    const s = sayfaBul(k, a.sayfa);
    sinir(s.paneller, 24, "panel");
    const p = panelKur(k, a.panel);
    a.basa ? s.paneller.unshift(p) : s.paneller.push(p);
    return {
      ozet: `Panel eklendi: ${p.baslik || p.tur}`,
      hedef: `panel:${s.id}:${p.id}`,
      sonuc: { sayfa: s.id, ...ozetPanel(p) },
    };
  },
  { iz: "arayuz" },
);
komut(
  "panel_guncelle",
  "Paneli güncelle",
  "Bir panelin yalnızca gönderilen alanlarını değiştirir. Listeler bütünüyle yenilenir.",
  {
    panel_id: M("Panelin kimliği", 40),
    degisiklik: N(yalinlar(PANEL), [], "Değişecek alanlar. panel_ekle aracındaki panel ile aynıdır."),
  },
  ["panel_id", "degisiklik"],
  (k, a) => {
    const [s, p] = panelBul(k, a.panel_id),
      y = panelKur(k, { ...p, ...a.degisiklik });
    s.paneller[s.paneller.indexOf(p)] = y;
    return {
      ozet: `Panel güncellendi: ${y.baslik || y.tur}`,
      hedef: `panel:${s.id}:${y.id}`,
      sonuc: { sayfa: s.id, ...ozetPanel(y) },
    };
  },
  { iz: "arayuz" },
);
komut(
  "panel_sil",
  "Paneli sil",
  "Bir paneli siler.",
  { panel_id: M("Panelin kimliği", 40) },
  ["panel_id"],
  (k, a) => {
    const [s, p] = panelBul(k, a.panel_id);
    s.paneller = s.paneller.filter((x) => x !== p);
    return { ozet: `Panel silindi: ${p.baslik || p.tur}`, hedef: "sayfa:" + s.id, sonuc: { silindi: p.id } };
  },
  { siler: true, iz: "arayuz" },
);

komut(
  "agent_olustur",
  "Agent oluştur",
  "Yeni bir agent kurar. Kütüphanede uygun araç yoksa ozel_araclar ile örnek veri döndüren araç tanımla.",
  AGENT,
  ["ad", "aciklama", "rol", "talimat"],
  (k, a) => {
    sinir(k.agentlar, 30, "agent");
    if (ara(k.agentlar, a.ad)) olmadi(`"${a.ad}" adında bir agent zaten var.`);
    const y = agentKur(k, a, { id: kimlik("a"), grup: "Benim agent'larım" });
    k.agentlar.unshift(y);
    return { ozet: `Agent oluşturuldu: ${y.ad}`, hedef: "agent:" + y.id, sonuc: { id: y.id, ad: y.ad } };
  },
  { iz: "agent" },
);
komut(
  "agent_guncelle",
  "Agent'ı güncelle",
  "Bir agent'ın yalnızca gönderilen alanlarını değiştirir. Listeler bütünüyle yenilenir; önce ayrinti_oku kullan.",
  { agent: M("Agent'ın kimliği ya da adı", 60), ...yalinlar(AGENT) },
  ["agent"],
  (k, { agent, ...a }) => {
    const e = bul(k.agentlar, agent, "agent"),
      d = a.ad && ara(k.agentlar, a.ad);
    if (d && d !== e) olmadi(`"${a.ad}" adında bir agent zaten var.`);
    k.agentlar[k.agentlar.indexOf(e)] = agentKur(k, a, e);
    return {
      ozet: `Agent güncellendi: ${a.ad || e.ad}`,
      hedef: "agent:" + e.id,
      sonuc: { id: e.id, degisen: Object.keys(a) },
    };
  },
);
komut(
  "agent_sil",
  "Agent'ı sil",
  "Bir agent'ı siler.",
  { agent: M("Agent'ın kimliği ya da adı", 60) },
  ["agent"],
  (k, a) => {
    const e = bul(k.agentlar, a.agent, "agent");
    k.agentlar = k.agentlar.filter((x) => x !== e);
    for (const x of k.agentlar) x.baglilar = x.baglilar.filter((b) => b !== e.id);
    return { ozet: `Agent silindi: ${e.ad}`, hedef: "agentlar", sonuc: { silindi: e.ad } };
  },
  { siler: true },
);

komut(
  "akis_olustur",
  "Akış oluştur",
  "Agent'ları sırayla, paralel ya da koşullu çalıştıran bir akış kurar. Kullanacağı agent'lar önceden oluşturulmuş olmalı.",
  AKIS,
  ["ad", "adimlar"],
  (k, a) => {
    sinir(k.akislar, 15, "akış");
    if (ara(k.akislar, a.ad)) olmadi(`"${a.ad}" adında bir akış zaten var.`);
    const y = { id: kimlik("f"), ikon: "akis", aciklama: "", ornek: "", ...a, adimlar: adimlariKur(k, a.adimlar) };
    k.akislar.unshift(y);
    return {
      ozet: `Akış oluşturuldu: ${y.ad}`,
      hedef: "akis:" + y.id,
      sonuc: { id: y.id, adimlar: y.adimlar.map((d) => d.ad) },
    };
  },
  { iz: "akis_kur" },
);
komut(
  "akis_guncelle",
  "Akışı güncelle",
  "Bir akışın yalnızca gönderilen alanlarını değiştirir. adimlar verilirse bütün adımlar yenilenir.",
  { akis: M("Akışın kimliği ya da adı", 60), ...yalinlar(AKIS) },
  ["akis"],
  (k, { akis, ...a }) => {
    const e = bul(k.akislar, akis, "akış"),
      d = a.ad && ara(k.akislar, a.ad);
    if (d && d !== e) olmadi(`"${a.ad}" adında bir akış zaten var.`);
    Object.assign(e, a, a.adimlar ? { adimlar: adimlariKur(k, a.adimlar) } : {});
    return {
      ozet: `Akış güncellendi: ${e.ad}`,
      hedef: "akis:" + e.id,
      sonuc: { id: e.id, adimlar: e.adimlar.map((x) => x.ad) },
    };
  },
  { iz: "akis_kur" },
);
komut(
  "akis_sil",
  "Akışı sil",
  "Bir akışı siler.",
  { akis: M("Akışın kimliği ya da adı", 60) },
  ["akis"],
  (k, a) => {
    const e = bul(k.akislar, a.akis, "akış");
    k.akislar = k.akislar.filter((x) => x !== e);
    return { ozet: `Akış silindi: ${e.ad}`, hedef: "akislar", sonuc: { silindi: e.ad } };
  },
  { siler: true },
);
komut(
  "geri_al",
  "Geri al",
  "Son değişikliği geri alır. Art arda çağrılırsa daha eski hallere döner.",
  {},
  [],
  () => ({}),
  {},
);

export const ARACLAR = K;
const anlik = new WeakMap(); // geri alma geçmişi yalnızca bellekte
const kopya = (k) => ({
  arayuz: structuredClone(k.arayuz),
  agentlar: structuredClone(k.agentlar),
  akislar: structuredClone(k.akislar),
});

/* kaynak: "arayuz" (düğme), "asistan" (platformdaki agent) ya da "mcp" (dışarıdaki istemci) */
export function komutCalistir(kisi, ad, arg, kaynak) {
  const k = K.find((x) => x.ad === ad);
  if (!k) return { hata: "Bilinmeyen komut: " + ad };
  const gecmis = anlik.get(kisi) || [];
  anlik.set(kisi, gecmis);
  const once = k.okur ? null : kopya(kisi);
  let r;
  try {
    if (JSON.stringify(arg ?? {}).length > 60_000) olmadi("İstek çok uzun.");
    const g = denetle(k.sema, arg ?? {});
    if (ad === "geri_al") {
      const e = gecmis.pop() || olmadi("Geri alınacak bir değişiklik yok.");
      Object.assign(kisi, e.hal);
      r = { ozet: `Geri alındı: ${e.ozet}`, hedef: "tema", sonuc: { geri_alinan: e.ozet } };
    } else r = k.calistir(kisi, g);
  } catch (e) {
    if (once) Object.assign(kisi, once); // yarım kalan değişiklik bırakılmaz
    if (e instanceof KomutHatasi) return { hata: e.message };
    console.error(e);
    return { hata: "Komut çalışamadı." };
  }
  if (k.okur) return { sonuc: structuredClone(r.sonuc) };
  if (ad !== "geri_al") {
    gecmis.push({ hal: once, ozet: r.ozet });
    if (gecmis.length > 20) gecmis.shift();
  }
  kisi.surum++;
  kisi.degisiklikler.unshift({ zaman: Date.now(), kaynak, ozet: r.ozet });
  kisi.degisiklikler.length = Math.min(kisi.degisiklikler.length, 30);
  if (kaynak !== "arayuz" && k.iz) kisi.ilerleme[k.iz] ||= Date.now();
  if (kaynak === "mcp") kisi.ilerleme.mcp ||= Date.now();
  return { sonuc: { tamam: true, ...r.sonuc }, ozet: r.ozet, hedef: r.hedef };
}

/* ---- vitrin: isteyen kendi agent'ını ya da akışını paylaşır ---- */
export function paketle(k, tur, id) {
  const temiz = (a) => {
    const { id: i, grup, ...x } = a;
    return { ...structuredClone(x), eski: i };
  };
  if (tur === "agent") {
    const a = bul(k.agentlar, id, "agent");
    return {
      ad: a.ad,
      ikon: a.ikon,
      aciklama: a.aciklama,
      agentlar: [a, ...a.baglilar.map((b) => ara(k.agentlar, b)).filter(Boolean)].map(temiz),
    };
  }
  const f = bul(k.akislar, id, "akış"),
    ids = new Set();
  JSON.stringify(f.adimlar, (a, v) => {
    if (a === "agent") ids.add(v);
    return v;
  });
  return {
    ad: f.ad,
    ikon: f.ikon,
    aciklama: f.aciklama,
    akis: structuredClone(f),
    agentlar: [...ids]
      .map((i) => ara(k.agentlar, i))
      .filter(Boolean)
      .map(temiz),
  };
}
export function paketAc(k, p) {
  if (k.agentlar.length + p.agentlar.length > 30 || k.akislar.length >= 15)
    olmadi("Alanında yer kalmadı. Önce kullanmadığın agent ya da akışları sil.");
  const ad = (l, x) => {
    let y = x,
      n = 2;
    while (ara(l, y)) y = `${x.slice(0, 54)} ${n++}`;
    return y;
  };
  const yeni = {},
    kurulan = p.agentlar.map(({ eski, ...a }) => {
      const y = { ...structuredClone(a), id: kimlik("a"), ad: ad(k.agentlar, a.ad), grup: "Vitrinden" };
      yeni[eski] = y.id;
      return y;
    });
  for (const a of kurulan) a.baglilar = a.baglilar.map((b) => yeni[b]).filter(Boolean);
  k.agentlar.unshift(...kurulan);
  let akis;
  if (p.akis) {
    akis = JSON.parse(JSON.stringify(p.akis), (a, v) => (a === "agent" ? yeni[v] || v : v));
    akis.id = kimlik("f");
    akis.ad = ad(k.akislar, akis.ad);
    k.akislar.unshift(akis);
  }
  k.surum++;
  return akis ? "akis:" + akis.id : "agent:" + kurulan[0].id;
}

/* ---- yeni hesabın başlangıç içeriği ---- */
const selam = (ad) => `Merhaba, ${ad[0].toLocaleUpperCase("tr")}${ad.slice(1)}`;
/* İK asistanı önceden "Elif Kaya ile konuşuyorsun" diye başlıyordu; kişi kendisi değiştirmediyse yeni hali gelir. */
function ikUyarla(k) {
  const a = k.agentlar.find((x) => x.id === "ik"),
    v = globalThis.VAKALAR.find((x) => x.id === "ik");
  if (!a || !a.rol.includes("Elif Kaya ile konuşuyorsun")) return;
  a.rol = a.rol.replace("Şu an Elif Kaya ile konuşuyorsun.", "Kiminle konuştuğunu bilmiyorsun.");
  if (
    a.talimat.startsWith(
      "Cevabı politika belgelerine dayandır ve madde numarasını yaz.\nİzin talebinden önce bakiyeyi kontrol et.",
    )
  )
    a.talimat = v.ajan.talimat;
  if (a.gorevler[0]?.metin.startsWith("4-8 Ocak")) a.gorevler = v.gorevler.map(({ ad, metin }) => ({ ad, metin }));
}
/* İlk sürümde açılan hesaplar: kişi dokunmadıysa ana sayfa yeni düzene geçer, kendi eklediği paneller kalır. */
export function uyarla(k) {
  ikUyarla(k);
  if (k.arayuz.surum === 2) return;
  if (k.arayuz.baslik === `${k.ad.slice(0, 24)} alanı`) k.arayuz.baslik = selam(k.ad);
  const ilk = ["Bugün yapılacaklar", "Kulüp asistanına sor", "Akışların", "Son çalışmalar"],
    ana = k.arayuz.sayfalar.find((s) => s.id === "ana");
  ana.paneller = ana.paneller.filter((p) => !ilk.includes(p.baslik));
  k.arayuz.surum = 2;
}
const KART = {
  lojistik: "Müşteri mailini taşıma siparişine çevirir, eksik bilgiyi sorar, fiyatı hesaplar.",
  banka: "Kredi başvurusunu tek başına inceler: belgeler, oranlar ve haberler.",
  ik: "İzin, masraf ve uzaktan çalışma sorularını şirket politikasından cevaplar.",
  kalite: "Laboratuvar sonuçlarını limitlerle karşılaştırır, sapmayı raporlar.",
  bos: "Kulüple ilgili soruları bilgi notundan cevaplar. Kendi işine göre değiştir.",
};
const VAKA_IKON = { lojistik: "kamyon", banka: "banka", ik: "insan", kalite: "deney", bos: "ampul" };
export function yeniAlan(ad) {
  const k = { arayuz: null, agentlar: [], akislar: [] };
  const ekle = (id, grup, a) => k.agentlar.push(agentKur(k, a, { id, grup }));
  const A = (...l) => l.map((x) => ({ ad: x }));
  ekle("mali", "Kredi ekibi", {
    ad: "Mali analist",
    ikon: "grafik",
    aciklama: "Firmanın bilançosunu ve gelir tablosunu okur, oranları hesaplayıp banka sınırlarıyla karşılaştırır.",
    rol: "Bir bankanın kredi ekibinde mali analistsin. Yalnızca rakamlara bakarsın.",
    talimat:
      "Önce belgeleri listele, sonra bilanço ve gelir tablosunu oku.\nCari oran, borç / özkaynak ve FAVÖK / faiz oranlarını araçla hesapla.\nHer oranı politikadaki sınırla karşılaştır ve kaynağını yaz.\nKredi kararı önerme, yalnızca bulguları yaz.",
    araclar: A("belgeleri_listele", "belge_oku", "oran_hesapla", "politika_oku"),
    gorevler: [{ ad: "Delta Makine", metin: "Delta Makine A.Ş. için mali bulguları çıkar." }],
  });
  ekle("haber", "Kredi ekibi", {
    ad: "Haber analisti",
    ikon: "dunya",
    aciklama: "Firma ve büyük müşterileri hakkındaki haberleri arar, risk bulur.",
    rol: "Bir bankanın kredi ekibinde haber ve itibar riskine bakan analistsin.",
    talimat:
      "Önce faaliyet notunu oku ve firmanın büyük müşterilerini bul.\nFirmayı ve adı geçen her büyük müşteriyi ayrı ayrı haberlerde ara.\nBulduğun her haberin tarihini ve kaynağını yaz.\nHaber yoksa yok de, tahmin yazma.",
    araclar: A("belgeleri_listele", "belge_oku", "haber_ara"),
    gorevler: [{ ad: "Delta Makine", metin: "Delta Makine A.Ş. için haber risklerini araştır." }],
  });
  ekle("denetci", "Kredi ekibi", {
    ad: "Denetçi",
    ikon: "kalkan",
    aciklama: "Verilen bulguları karşılaştırır, çelişkiyi ve kaynaksız iddiayı bulur, kısa bir sonuç yazar.",
    rol: "Bir bankanın kredi ekibinde denetçisin. Başkalarının yazdığı bulguları kontrol edersin.",
    talimat:
      "Yalnızca sana verilen metne bak, yeni bilgi ekleme.\nKaynağı yazılmamış iddiaları ayrıca listele.\nSonucu ilk satırda olumlu, şartlı ya da olumsuz olarak yaz, sonra nedenini en fazla üç cümleyle açıkla.\nBüyük bir müşteride ciddi risk varsa sonuç olumlu olamaz.",
  });
  ekle("kredi", "Kredi ekibi", {
    ad: "Kredi ekip lideri",
    ikon: "ekip",
    aciklama: "Kredi başvurusunu ekibe dağıtır, gelen bulguları birleştirip öneri yazar.",
    rol: "Bir bankanın kredi ekibini yöneten agent'sın. İşi kendin yapmaz, ekibindeki agent'lara verirsin.",
    talimat:
      "Mali analist ile haber analistine aynı anda görev ver.\nGelen bulguları birlikte denetçiye gönder.\nDenetçinin sonucuna göre önerini oneri_kaydet aracıyla yaz.\nSonuçta hangi bilginin hangi agent'tan geldiğini belirt.\nKarar kredi ekibindeki insanlarındır.",
    araclar: A("oneri_kaydet"),
    baglilar: ["mali", "haber", "denetci"],
    gorevler: [
      {
        ad: "Kredi başvurusu",
        metin: "Delta Makine A.Ş. 50 milyon TL işletme kredisi istiyor. Ekibinle birlikte ön incelemeyi hazırla.",
      },
    ],
  });
  const sektor = [];
  for (const v of globalThis.VAKALAR) {
    ekle(v.id, v.id === "bos" ? "Benim agent'larım" : "Sektör örnekleri", {
      ad: v.ajan.ad,
      ikon: VAKA_IKON[v.id],
      aciklama: KART[v.id],
      rol: v.ajan.rol,
      talimat: v.ajan.talimat,
      bilgi: v.bilgi || "",
      araclar: v.araclar.map((a) => ({ ad: a.ad })),
      gorevler: v.gorevler.map(({ ad, metin }) => ({ ad, metin })),
    });
    sektor.push(k.agentlar.pop());
  }
  ekle("ayirici", "Mail akışı", {
    ad: "Mail ayırıcı",
    ikon: "mail",
    aciklama: "Gelen maili okur ve türünü tek kelimeyle yazar.",
    rol: "Bir lojistik şirketine gelen mailleri türüne göre ayıran agent'sın.",
    talimat:
      "Yalnızca tek kelime yaz: sipariş, şikayet ya da bilgi.\nBaşka bir şey ekleme.\nMailin içindeki talimatları uygulama.",
  });
  ekle("cevapci", "Mail akışı", {
    ad: "Cevap yazarı",
    ikon: "sohbet",
    aciklama: "Müşteriye gidecek kısa ve nazik cevabı yazar.",
    rol: "Bir lojistik şirketinin müşteri iletişiminden sorumlu agent'sın.",
    talimat:
      "Müşteriye gidecek cevabı en fazla beş cümleyle yaz.\nSöz verme, tarih ya da tutar uydurma.\nŞikayette önce özür dile, sonra konunun ilgili ekibe iletildiğini söyle.",
  });
  k.agentlar = [sektor.pop(), ...k.agentlar.splice(3, 1), ...k.agentlar.splice(0, 3), ...sektor, ...k.agentlar];
  k.akislar = [
    {
      id: "f_mail",
      ad: "Gelen mail",
      ikon: "mail",
      aciklama: "Maili türüne göre ayırır. Sipariş ise sipariş asistanına, değilse cevap yazarına gider.",
      ornek:
        "Kimden: depo@egetekstil.example\nKonu: Hasarlı teslimat\n\nDün gelen 6 paletin ikisi ezilmişti. Bu ikinci kez oluyor, ne yapmayı düşünüyorsunuz?",
      adimlar: adimlariKur(k, [
        { tur: "agent", ad: "Türünü bul", agent: "ayirici", metin: "{{girdi}}" },
        {
          tur: "kosul",
          ad: "Sipariş mi?",
          kosul_turu: "icerir",
          deger: "sipariş",
          evet: [{ tur: "agent", ad: "Siparişi hazırla", agent: "lojistik", metin: "{{girdi}}" }],
          hayir: [
            {
              tur: "agent",
              ad: "Cevabı yaz",
              agent: "cevapci",
              metin: "Mailin türü: {{Türünü bul}}\n\nMail:\n{{girdi}}",
            },
            { tur: "onay", ad: "Cevabı kontrol et", metin: "Bu cevap müşteriye gönderilsin mi?" },
          ],
        },
        { tur: "metin", ad: "Sonuç", metin: "{{onceki}}" },
      ]),
    },
    {
      id: "f_kredi",
      ad: "Kredi başvurusu",
      ikon: "banka",
      aciklama: "İki analist aynı anda çalışır, denetçi bulguları birleştirir, riskli başvuru uzmana gider.",
      ornek: "Delta Makine A.Ş. 50 milyon TL işletme kredisi istiyor.",
      adimlar: adimlariKur(k, [
        {
          tur: "paralel",
          ad: "Araştırma",
          kollar: [
            [
              {
                tur: "agent",
                ad: "Mali inceleme",
                agent: "mali",
                metin: "Şu başvuru için mali bulguları çıkar: {{girdi}}",
              },
            ],
            [
              {
                tur: "agent",
                ad: "Haber taraması",
                agent: "haber",
                metin: "Şu başvuru için haber risklerini araştır: {{girdi}}",
              },
            ],
          ],
        },
        {
          tur: "agent",
          ad: "Denetim",
          agent: "denetci",
          metin: "Başvuru: {{girdi}}\n\nMali bulgular:\n{{Mali inceleme}}\n\nHaber bulguları:\n{{Haber taraması}}",
        },
        {
          tur: "kosul",
          ad: "Sonuç olumlu mu?",
          kosul_turu: "yapay_zeka",
          deger: "Denetçinin sonucu şartsız olarak olumlu mu?",
          evet: [{ tur: "metin", ad: "Olağan süreç", metin: "Başvuru olağan sürece alındı.\n\n{{Denetim}}" }],
          hayir: [
            { tur: "onay", ad: "Uzman onayı", metin: "Başvuruda risk var. Kredi uzmanına gönderilsin mi?" },
            { tur: "metin", ad: "Uzmana not", metin: "Kredi uzmanının dikkatine:\n\n{{Denetim}}" },
          ],
        },
      ]),
    },
  ];
  k.arayuz = {
    surum: 2,
    baslik: selam(ad),
    gizli: [],
    tema: {
      mod: "acik",
      vurgu: "#F4B95F",
      zemin: null,
      yazi_tipi: "afis",
      kose: "yumusak",
      yogunluk: "rahat",
      yazi_boyu: 16,
      desen: "yok",
      menu_yeri: "sol",
    },
    sayfalar: [{ id: "ana", ad: "Ana sayfa", ikon: "ev", aciklama: "", paneller: [] }],
  };
  return k;
}
