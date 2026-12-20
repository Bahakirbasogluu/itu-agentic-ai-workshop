/* Platformdaki tanım ile Python dosyası arasındaki çeviri. İki yön de burada:
   agentTanimi / akisTanimi: tanımı Python olarak yazar
   tanimOku: Python'daki tanımı okur. Python çalıştırmaz; yalnızca atamaları, sabit değerleri ve @arac fonksiyonlarını tanır. */
export const BAS = "# ==== TANIM ====",
  SON = "# ==== TANIM SONU ====";
export class KodHatasi extends Error {
  constructor(m, satir) {
    super(m);
    this.satir = satir;
  }
}

/* ---- yazma ---- */
const tek = (s) => JSON.stringify(String(s ?? ""));
export const pyMetin = (s) => {
  s = String(s ?? "");
  return s.includes("\n")
    ? `"""${s.replace(/\\/g, "\\\\").replace(/"""/g, '\\"\\"\\"').replace(/"$/, '\\"').replace(/\r/g, "\\r")}"""`
    : tek(s);
};
const pyListe = (l) => {
  const t = `[${l.map(tek).join(", ")}]`;
  return t.length <= 88 ? t : `[\n${l.map((x) => `    ${tek(x)},\n`).join("")}]`;
};
/* {{urun}} şablonu ile f"{urun}" aynı şeydir. */
const pySablon = (cevap, adlar) => {
  let sablon = false;
  const p = String(cevap)
    .split(/(\{\{\s*[^{}]+?\s*\}\})/)
    .map((x) => {
      const ad = /^\{\{\s*([^{}]+?)\s*\}\}$/.exec(x)?.[1];
      if (ad && adlar.includes(ad)) {
        sablon = true;
        return { ad };
      }
      return x;
    });
  return sablon
    ? "f" +
        pyMetin(p.map((x) => (x.ad ? `\u0001${x.ad}\u0002` : x.replace(/[{}]/g, "$&$&"))).join(""))
          .replace(/\u0001|\\u0001/g, "{")
          .replace(/\u0002|\\u0002/g, "}")
    : pyMetin(cevap);
};
const pyDeger = (v, g) => {
  if (!Array.isArray(v) && (v === null || typeof v !== "object"))
    return v === true
      ? "True"
      : v === false
        ? "False"
        : v == null
          ? "None"
          : typeof v === "number"
            ? String(v)
            : tek(v);
  const dizi = Array.isArray(v),
    ic = dizi ? v.map((x) => pyDeger(x, g + 4)) : Object.entries(v).map(([k, x]) => `${tek(k)}: ${pyDeger(x, g + 1)}`),
    [a, k] = dizi ? "[]" : "{}",
    t = `${a}${ic.join(", ")}${k}`;
  if (!ic.length || (g + t.length <= 92 && !t.includes("\n"))) return t;
  // Kısa alanlar yan yana, listeler kendi satırında durur: adımın ne yaptığı tek bakışta okunur.
  if (!dizi) {
    const s = [""];
    for (const x of ic) {
      if (s.at(-1) && (x.includes("\n") || s.at(-1).length + x.length + g > 88)) s.push("");
      s[s.length - 1] += (s.at(-1) ? ", " : "") + x;
      if (x.includes("\n")) s.push("");
    }
    return a + s.filter(Boolean).join(",\n" + " ".repeat(g + 1)) + k;
  }
  return `${a}\n${ic.map((x) => " ".repeat(g + 4) + x + ",\n").join("")}${" ".repeat(g)}${k}`;
};
export function agentTanimi(a, agentlar) {
  const ozel = a.ozel_araclar
    .map(
      (t) =>
        `\n\n@arac\ndef ${t.ad}(${t.parametreler.map((p) => p.ad + ": str").join(", ")}) -> str:\n    ${pyMetin([t.aciklama, ...(t.parametreler.length ? ["", ...t.parametreler.map((p) => `    ${p.ad}: ${p.aciklama}`)] : [])].join("\n") + (t.parametreler.length ? "\n    " : ""))}\n    return ${pySablon(
          t.cevap,
          t.parametreler.map((p) => p.ad),
        )}\n`,
    )
    .join("");
  return `AD = ${tek(a.ad)}
KART = ${pyMetin(a.aciklama)}  # diğer agent'lar işi buna bakarak verir
ROL = ${pyMetin(a.rol)}
TALIMAT = ${pyMetin(a.talimat)}
BILGI = ${pyMetin(a.bilgi)}

ARACLAR = ${pyListe(a.araclar.map((t) => t.ad))}  # platformun kütüphanesinden
ONAY = ${pyListe([...a.araclar, ...a.ozel_araclar].filter((t) => t.onay).map((t) => t.ad))}  # çalışmadan önce insana sorulur
EKIP = ${pyListe(a.baglilar.map((b) => agentlar.find((x) => x.id === b)?.ad).filter(Boolean))}  # görev verebileceği agent'lar
${ozel}`;
}
export function akisTanimi(f, agentlar) {
  const sade = (l) =>
    l.map(({ id, ...a }) => ({
      ...a,
      ...(a.agent ? { agent: agentlar.find((x) => x.id === a.agent)?.ad || a.agent } : {}),
      ...(a.evet ? { evet: sade(a.evet), hayir: sade(a.hayir) } : {}),
      ...(a.kollar ? { kollar: a.kollar.map(sade) } : {}),
    }));
  return `AD = ${tek(f.ad)}\nKART = ${pyMetin(f.aciklama)}\nORNEK = ${pyMetin(f.ornek)}\n\n# {{girdi}}: akışın girdisi. {{onceki}}: önceki adımın çıktısı. {{Adım adı}}: o adımın çıktısı.\nADIMLAR = ${pyDeger(sade(f.adimlar), 0)}\n`;
}

/* ---- okuma ---- */
const KACIS = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "\n": "", b: "\b", f: "\f", "/": "\\/" };
export function tanimOku(kod) {
  let i = 0;
  const satirNo = (n = i) => kod.slice(0, n).split("\n").length,
    olmadi = (m, n) => {
      throw new KodHatasi(m, satirNo(n));
    };
  /* ic: parantez içi; orada satır sonu da boşluk sayılır */
  const bosluk = (ic) => {
    for (;;) {
      if (kod[i] === " " || kod[i] === "\t" || (ic && /[\n\r]/.test(kod[i] || ""))) i++;
      else if (kod[i] === "#") while (i < kod.length && kod[i] !== "\n") i++;
      else if (kod[i] === "\\" && kod[i + 1] === "\n") i += 2;
      else return;
    }
  };
  const uyan = (r) => {
    r.lastIndex = i;
    const m = r.exec(kod);
    if (m) i += m[0].length;
    return m;
  };
  const ISIM = /[\p{L}_][\p{L}\p{N}_]*/uy,
    METIN = /([rRfFbBuU]{0,2})("""|'''|"|')/y;
  function metin(parametreler) {
    const bas = i,
      m = uyan(METIN);
    if (!m) return null;
    const on = m[1].toLowerCase(),
      ham = on.includes("r"),
      f = on.includes("f"),
      t = m[2];
    let s = "";
    if (f && !parametreler) olmadi('f"..." yalnızca araç fonksiyonunun return satırında kullanılabilir.', bas);
    if (on.includes("b")) olmadi("Bayt metni kullanılamaz.", bas);
    for (;;) {
      if (i >= kod.length || (t.length === 1 && kod[i] === "\n")) olmadi("Tırnak kapanmamış.", bas);
      if (kod.startsWith(t, i)) {
        i += t.length;
        return s;
      }
      if (kod[i] === "\\" && !ham) {
        const u = uyan(/\\(?:u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2}))/y);
        if (u) {
          s += String.fromCharCode(parseInt(u[1] || u[2], 16));
          continue;
        }
        const k = kod[i + 1];
        s += k in KACIS && k !== "/" ? KACIS[k] : "\\" + k;
        i += 2;
        continue;
      }
      if (f && kod[i] === "{") {
        if (kod[i + 1] === "{") {
          s += "{";
          i += 2;
          continue;
        }
        const p = uyan(/\{\s*([\p{L}_][\p{L}\p{N}_]*)\s*\}/uy);
        if (!p)
          olmadi(
            "f-string içinde yalnızca parametre adı kullanılabilir. Gerçek kod için dosyayı indirip kendi bilgisayarında çalıştır.",
          );
        if (!parametreler.includes(p[1])) olmadi(`"${p[1]}" bu aracın parametresi değil.`, i - 1);
        s += `{{${p[1]}}}`;
        continue;
      }
      if (f && kod[i] === "}") {
        if (kod[i + 1] !== "}") olmadi("f-string içinde tek başına } olamaz.");
        s += "}";
        i += 2;
        continue;
      }
      s += kod[i++];
    }
  }
  function metinler(p) {
    let s = metin(p);
    if (s === null) return null;
    for (;;) {
      const geri = i;
      bosluk(true);
      const y = metin(p);
      if (y === null) {
        i = geri;
        return s;
      }
      s += y;
    }
  }
  const ayrilmis = (kapa, al) => {
    const l = [];
    for (;;) {
      bosluk(true);
      if (kod[i] === kapa) {
        i++;
        return l;
      }
      l.push(al());
      bosluk(true);
      if (kod[i] === ",") i++;
      else if (kod[i] !== kapa) olmadi(i >= kod.length ? `${kapa} eksik.` : "Virgül eksik.");
    }
  };
  function deger(ic) {
    bosluk(ic);
    const bas = i,
      k = kod[i];
    if (k === "[") {
      i++;
      return ayrilmis("]", () => deger(true));
    }
    if (k === "(") {
      i++;
      const v = deger(true);
      bosluk(true);
      if (kod[i] !== ")") olmadi(") eksik.");
      i++;
      return v;
    }
    if (k === "{") {
      i++;
      return Object.fromEntries(
        ayrilmis("}", () => {
          const a = deger(true);
          if (typeof a !== "string") olmadi("Anahtar tırnak içinde olmalı.", bas);
          bosluk(true);
          if (kod[i] !== ":") olmadi(": eksik.");
          i++;
          return [a, deger(true)];
        }),
      );
    }
    const s = ic ? metinler() : metin();
    if (s !== null) return s;
    const n = uyan(/-?\d+(?:\.\d+)?/y);
    if (n) return Number(n[0]);
    const ad = uyan(ISIM)?.[0];
    if (ad === "True") return true;
    if (ad === "False") return false;
    if (ad === "None") return null;
    return ad
      ? olmadi(`${ad} tanınmadı. Burada sabit bir değer olmalı; metinleri tırnak içine al.`, bas)
      : olmadi("Bir değer bekleniyor.", bas);
  }
  const satirSonu = () => {
    bosluk();
    if (i < kod.length && !uyan(/\r?\n/y)) olmadi("Satırın sonunda fazladan yazı var.");
  };
  const girinti = () => {
    for (;;) {
      const g = uyan(/[ \t]*/y)[0];
      if (kod[i] === "\n") {
        i++;
        continue;
      }
      if (kod[i] === "#") {
        while (i < kod.length && kod[i] !== "\n") i++;
        i++;
        continue;
      }
      return g.length;
    }
  };
  function fonksiyon() {
    if (!uyan(/def[ \t]+/y)) olmadi("@arac satırından sonra def gelmeli.");
    const ad = uyan(/[A-Za-z_]\w*/y)?.[0] || olmadi("Fonksiyonun adı eksik.");
    bosluk();
    if (kod[i++] !== "(") olmadi("( eksik.", i - 1);
    const par = ayrilmis(")", () => {
      const p = uyan(/[A-Za-z_]\w*/y)?.[0] || olmadi("Parametre adı eksik.");
      bosluk(true);
      if (kod[i] === ":") {
        i++;
        bosluk(true);
        if (!uyan(/[\w.| \[\]]+/y)) olmadi("Parametrenin türü eksik.");
      }
      if (kod[i] === "=") olmadi("Platformdaki araçlarda varsayılan değer kullanılamaz.");
      return p;
    });
    bosluk();
    if (uyan(/->/y)) {
      bosluk();
      uyan(/[\w.| \[\]]+/y);
    }
    bosluk();
    if (kod[i] !== ":") olmadi(": eksik.");
    i++;
    satirSonu();
    if (!girinti()) olmadi("Fonksiyonun içi girintili olmalı.");
    const bas = i,
      belge = metin();
    if (belge === null)
      olmadi('Aracın ne işe yaradığını def satırının altına """...""" ile yaz. Model aracı buna bakarak seçer.', bas);
    satirSonu();
    const sat = belge
        .trim()
        .split("\n")
        .map((x) => x.trim()),
      not = {};
    let aciklama = [];
    for (const x of sat) {
      const p = /^(\w+): (.+)$/.exec(x);
      if (p && par.includes(p[1])) not[p[1]] = p[2];
      else aciklama.push(x);
    }
    if (!girinti()) olmadi("return satırı eksik.", bas);
    const rb = i;
    if (!uyan(/return\b[ \t]*/y))
      olmadi(
        'Platformdaki araçlar yalnızca örnek metin döndürür: return "...". Gerçek kod için dosyayı indirip kendi bilgisayarında çalıştır.',
        rb,
      );
    let c;
    if (kod[i] === "(") {
      i++;
      bosluk(true);
      c = metinler(par);
      bosluk(true);
      if (kod[i++] !== ")") olmadi(") eksik.", i - 1);
    } else c = metin(par);
    if (c === null)
      olmadi(
        'return satırında tırnak içinde bir metin olmalı, ör. return f"{urun}: 14 adet". Gerçek kod için dosyayı indir.',
        rb,
      );
    satirSonu();
    return {
      ad,
      aciklama: aciklama.join("\n").trim(),
      parametreler: par.map((p) => ({ ad: p, aciklama: not[p] || p })),
      cevap: c,
    };
  }
  const t = { araclar: [], satir: {} };
  while (i < kod.length) {
    if (uyan(/[ \t]*(?:#[^\n]*)?(?:\r?\n|$)/y)?.[0]) continue;
    if (i >= kod.length) break;
    const bas = i;
    if (uyan(/@arac[ \t]*/y)) {
      satirSonu();
      const a = fonksiyon();
      if (t.araclar.some((x) => x.ad === a.ad)) olmadi(`"${a.ad}" iki kez yazılmış.`, bas);
      t.araclar.push(a);
      t.satir[a.ad] = satirNo(bas);
      continue;
    }
    if (/[ \t]/.test(kod[i])) olmadi("Bu satır girintili olmamalı.");
    if (kod.startsWith("def ", i)) olmadi("def satırının üstüne @arac yaz.");
    const ad = uyan(ISIM)?.[0] || olmadi("Bu satır okunamadı.");
    bosluk();
    if (kod[i] !== "=")
      olmadi(`"${ad}" okunamadı. Burada AD = ... gibi atamalar ve @arac fonksiyonları olabilir.`, bas);
    i++;
    t[ad === "araclar" || ad === "satir" ? "_" : ad] = deger();
    t.satir[ad] = satirNo(bas);
    satirSonu();
  }
  return t;
}

/* Okunan tanımı platform komutunun alanlarına çevirir; yalnızca değişenler döner. */
const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const bak = (t, beklenen) => {
  for (const [k, tur] of Object.entries(beklenen)) {
    if (t[k] === undefined) throw new KodHatasi(`${k} satırı eksik.`);
    if (
      tur === "metin"
        ? typeof t[k] !== "string"
        : !Array.isArray(t[k]) || (tur === "adlar" && t[k].some((x) => typeof x !== "string"))
    )
      throw new KodHatasi(
        `${k} ${tur === "metin" ? "tırnak içinde bir metin" : "köşeli parantez içinde bir liste"} olmalı.`,
        t.satir[k],
      );
  }
  for (const k of Object.keys(t))
    if (!(k in beklenen) && k !== "araclar" && k !== "satir")
      throw new KodHatasi(
        `${k} platformda karşılığı olmayan bir ad. Kullanılabilecekler: ${Object.keys(beklenen).join(", ")}.`,
        t.satir[k],
      );
};
export function agentDegisikligi(t, a, agentlar) {
  bak(t, {
    AD: "metin",
    KART: "metin",
    ROL: "metin",
    TALIMAT: "metin",
    BILGI: "metin",
    ARACLAR: "adlar",
    ONAY: "adlar",
    EKIP: "adlar",
  });
  const bilinen = [...t.ARACLAR, ...t.araclar.map((x) => x.ad)],
    yok = t.ONAY.find((x) => !bilinen.includes(x));
  if (yok) throw new KodHatasi(`ONAY içindeki "${yok}" bu agent'ın aracı değil.`, t.satir.ONAY);
  const id = (ad) => agentlar.find((x) => x.ad.toLocaleLowerCase("tr") === ad.trim().toLocaleLowerCase("tr"))?.id;
  for (const e of t.EKIP) if (!id(e)) throw new KodHatasi(`EKIP içindeki "${e}" adlı agent yok.`, t.satir.EKIP);
  const y = {
    ad: t.AD,
    aciklama: t.KART,
    rol: t.ROL,
    talimat: t.TALIMAT,
    bilgi: t.BILGI,
    araclar: t.ARACLAR.map((ad) => ({ ad, onay: t.ONAY.includes(ad) })),
    ozel_araclar: t.araclar.map((x) => ({ ...x, onay: t.ONAY.includes(x.ad) })),
    baglilar: t.EKIP.map(id),
  };
  const eski = {
    ...a,
    ozel_araclar: a.ozel_araclar.map((x) => ({
      ad: x.ad,
      aciklama: x.aciklama,
      parametreler: x.parametreler.map((p) => ({ ad: p.ad, aciklama: p.aciklama })),
      cevap: x.cevap,
      onay: x.onay,
    })),
    araclar: a.araclar.map((x) => ({ ad: x.ad, onay: x.onay })),
  };
  return Object.fromEntries(Object.entries(y).filter(([k, v]) => !ayni(v, eski[k])));
}
export function akisDegisikligi(t, f, agentlar) {
  bak(t, { AD: "metin", KART: "metin", ORNEK: "metin", ADIMLAR: "liste" });
  if (t.araclar.length) throw new KodHatasi("Araçlar agent'a yazılır, akışa değil.", t.satir[t.araclar[0].ad]);
  const y = { ad: t.AD, aciklama: t.KART, ornek: t.ORNEK },
    d = Object.fromEntries(Object.entries(y).filter(([k, v]) => v !== (f[k] || "")));
  if (!ayni(t.ADIMLAR, tanimOku(akisTanimi(f, agentlar)).ADIMLAR)) d.adimlar = t.ADIMLAR;
  return d;
}

/* ---- renklendirme ---- */
const AN = new Set(
  "False None True and as async await break class continue def del elif else except finally for from global if import in is lambda not or pass raise return try while with yield".split(
    " ",
  ),
);
/* Her satır için [tür, metin] parçaları. Birden çok satıra yayılan metinler satırlara bölünür. */
export function renklendir(kod) {
  const satirlar = [[]],
    ekle = (tur, s) =>
      s.split("\n").forEach((p, n) => {
        if (n) satirlar.push([]);
        if (p) satirlar.at(-1).push([tur, p]);
      });
  const r =
    /(#[^\n]*)|([rfbuRFBU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(@[\w.]+)|(\b\d+(?:\.\d+)?\b)|([\p{L}_][\p{L}\p{N}_]*)|([\s\S])/gu;
  let m,
    once = "";
  while ((m = r.exec(kod))) {
    if (m[1]) ekle("not", m[1]);
    else if (m[2]) ekle("metin", m[2]);
    else if (m[3]) ekle("sus", m[3]);
    else if (m[4]) ekle("sayi", m[4]);
    else if (m[5]) {
      ekle(
        AN.has(m[5])
          ? "anahtar"
          : /^(def|class)$/.test(once) || kod[r.lastIndex] === "("
            ? "fonk"
            : /^[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ_]+$/.test(m[5])
              ? "sabit"
              : "",
        m[5],
      );
      once = m[5];
    } else ekle("", m[6]);
  }
  return satirlar;
}
