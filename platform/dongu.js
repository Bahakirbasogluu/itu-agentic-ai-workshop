/* Döngüyü kur: agent döngüsü dört adımda, kodun yanında çalışarak kurulur.
   Soldaki metin kod/dongu.py dosyasıdır. Sağda aynı adımları donguKos çalıştırır; Python tarayıcıda çalışmaz. */
import { agentBul, azHareket, bildir, dugme, durum, el, eminMisin, ikon, ikonDugme, iste, pencere } from "./ortak.js";
import { renklendir } from "./kod-uret.js";
import { modeleSor } from "./motor.js";
import { sorKur } from "./sohbet.js";
import { duragaGit, kodAdiAl, kodSecici, satirCiz, yolSeridi, yaziBoyu } from "./kod.js";

const COLAB =
  "https://colab.research.google.com/github/Bahakirbasogluu/itu-agentic-ai-workshop/blob/main/colab/agent_atolyesi.ipynb";
export const ADIMLAR = [
  {
    ad: "Model",
    anlat: "Model bir mesaj listesi alır, bir mesaj yazar. Her istek sıfırdan başlar.",
    dene: ["Adım Deniz.", "Adım ne?"],
    sonra: "Önceki mesaj gitmediği için model adını bilmiyor.",
  },
  {
    ad: "Hafıza",
    anlat: "Hafıza bir listedir. Her soruda listenin tamamı yeniden gönderilir.",
    dene: ["Adım Deniz.", "Adım ne?"],
    sonra: "Model hatırlamadı, önceki mesajları biz yeniden gönderdik.",
  },
  {
    ad: "Araç",
    anlat: "Modele bir fonksiyonun tanımını veriyoruz. Fonksiyonun içini görmez.",
    dene: ["SIP-1187 nerede?"],
    sonra: "Araç çalışmadı. Model yalnızca istedi, isteği çalıştıracak kod henüz yok.",
  },
  {
    ad: "Döngü ve onay",
    anlat: "Araç istendikçe çalıştırıp sonucu geri veriyoruz. Model araç istemeyince iş biter.",
    dene: ["SIP-1187 nerede?"],
    sonra: "Agent bu: model, hafıza, araç ve bunları döndüren döngü.",
  },
];
/* dongu.py içindeki ARACLAR ve kargo_bak ile aynıdır; testte karşılaştırılır. */
export const ARACLAR = [
  {
    type: "function",
    function: {
      name: "kargo_bak",
      description: "Bir siparişin nerede olduğunu söyler.",
      parameters: { type: "object", required: ["siparis_no"], properties: { siparis_no: { type: "string" } } },
    },
  },
];
export const kargoBak = (siparisNo) => `${siparisNo}: Bursa deposunda, yarın yola çıkıyor`;

/* dongu.py dosyasını bağlantı bölümü ve dört adıma ayırır. */
export function donguBol(metin) {
  const [bas, ...adimlar] = metin.split(/^# ==== ADIM \d: .+ ====\n/m);
  return { bas: bas.trim(), adimlar: adimlar.map((a) => a.trim()) };
}

/* dongu.py içindeki dört adımın aynısı. satir(n) kodda "# n." ile başlayan satırı gösterir, olay(o) ekrana yazar. */
export async function donguKos({ adim, metin, hafiza, sor, onay, satir, olay, enFazla = 8 }) {
  const soru = { role: "user", content: metin },
    araclar = adim >= 3 ? ARACLAR : undefined,
    mesajlar = adim === 2 ? hafiza : [];
  if (adim === 2) await satir(1);
  mesajlar.push(soru);
  for (let tur = 0; tur < (adim === 4 ? enFazla : 1); tur++) {
    if (adim === 2) await satir(2);
    if (adim === 4) await satir(1);
    olay({ t: "gitti", mesajlar: [...mesajlar], araclar });
    const cevap = await sor(mesajlar, araclar),
      istekler = cevap.tool_calls || [];
    if (adim === 2) await satir(3);
    if (adim === 4) await satir(2);
    mesajlar.push({
      role: "assistant",
      ...(cevap.content && { content: cevap.content }),
      ...(istekler.length && { tool_calls: istekler }),
    });
    for (const i of istekler) olay({ t: "istek", ad: i.function.name, bilgiler: i.function.arguments });
    if (!istekler.length) {
      if (adim === 4) await satir(5);
      olay({ t: "cevap", metin: cevap.content });
    }
    if (adim !== 4 || !istekler.length) return mesajlar;
    for (const i of istekler) {
      const bilgiler = JSON.parse(i.function.arguments);
      await satir(3);
      const sonuc = (await onay(i.function.name, bilgiler)) ? kargoBak(bilgiler.siparis_no) : "Kullanıcı onay vermedi.";
      olay({ t: "sonuc", metin: sonuc });
      await satir(4);
      mesajlar.push({ role: "tool", tool_call_id: i.id, content: sonuc });
    }
  }
  olay({ t: "cevap", metin: "Adım sınırına ulaştım." });
  return mesajlar;
}

const ROL = { user: "Sen", assistant: "Model", tool: "Araç" };
const mesajMetni = (m) =>
  m.content || "İstek: " + m.tool_calls.map((c) => `${c.function.name}(${c.function.arguments})`).join(", ");

/* Colab'a geçiş tek pencereden: bağlantı kopyalanır, defter açılır, ilk hücreye yapıştırılır. */
function colabPenceresi() {
  const kopyala = async () => {
    if (
      durum.ben.mcpVar &&
      !(await eminMisin(
        "Yeni bağlantı oluşturulsun mu?",
        "Eski MCP adresinle kurulan bağlantılar çalışmaz.",
        "Oluştur",
      ))
    )
      return;
    try {
      const { anahtar } = await iste("api/mcp-anahtar", { method: "POST", govde: {} });
      durum.ben.mcpVar = true;
      await navigator.clipboard.writeText(new URL("mcp", location.origin + "/").href + "/" + anahtar);
      bildir("Bağlantın kopyalandı. Colab'daki ilk hücreye yapıştır.");
    } catch (e) {
      bildir(e.name === "NotAllowedError" ? "Kopyalanamadı. Adresini MCP ekranından oluştur." : e.message);
    }
  };
  pencere(
    "Colab'da çalıştır",
    el(
      ".kod-yardim",
      el("p", "Aynı dört adım Colab'da ayrı hücrelerde. Model bizden, anahtar alman gerekmez."),
      el(
        "ol",
        el("li", dugme("Bağlantımı kopyala", "ikincil", kopyala, "kopya")),
        el("li", el("a.ikincil", { href: COLAB, target: "_blank", rel: "noopener" }, ikon("ayri"), "Colab'ı aç")),
        el(
          "li",
          "İlk hücreyi çalıştır. Google uyarı gösterirse Yine de çalıştır de, çıkan kutuya bağlantını yapıştır.",
        ),
      ),
      el("p.soluk", "Bağlantı sana özeldir, kimseyle paylaşma. Google hesabı gerekir."),
    ),
    [["Tamam", "ana"]],
  );
}

let dosya;
const dosyaAl = () =>
  (dosya ||= fetch("kod/dongu.py", { cache: "no-cache" })
    .then((c) => {
      if (!c.ok) throw new Error("Kod dosyası açılamadı.");
      return c.text();
    })
    .catch((e) => {
      dosya = null;
      throw e;
    }));

/* Başka durağa gidip dönünce kalınan adımdan devam edilir. */
let sonAdim = 1;
export function donguSayfasi() {
  let adim = sonAdim,
    iptal = null,
    hafiza = [],
    bolumler = [];
  const adimlar = el("ol.dongu-adimlar", { "aria-label": "Adımlar" }),
    kodYeri = el(".kod-govde.kaydir"),
    anlat = el("p.dongu-anlat"),
    liste = el("ol.dongu-iz", { "aria-live": "polite" }),
    giden = el("ol.dongu-giden"),
    gidenBaslik = el("h3"),
    oneriler = el(".oneriler"),
    girdi = el("input", { maxlength: 300, "aria-label": "Mesajın", placeholder: "Mesajını yaz" }),
    yolla = el("button.ana", { type: "submit" }, ikon("oynat"), el("span", "Çalıştır")),
    altDugme = el(".dongu-sonra");

  const ekle = (sinif, ...icerik) => {
    const e = el("li." + sinif, ...icerik);
    liste.append(e);
    e.scrollIntoView({ block: "nearest", behavior: azHareket() ? "auto" : "smooth" });
  };
  function gidenCiz(mesajlar, araclar) {
    gidenBaslik.textContent = mesajlar.length ? `Modele giden: ${mesajlar.length} mesaj` : "Modele giden";
    giden.replaceChildren(
      ...(mesajlar.length
        ? mesajlar.map((m) => el("li." + m.role, el("b", ROL[m.role]), el("span", mesajMetni(m))))
        : [el("li.bos-satir", el("span", "Bir mesaj gönderince burada görünür."))]),
      ...(araclar
        ? [el("li.tanim", el("b", "Tanım"), el("span", araclar.map((a) => a.function.name).join(", ")))]
        : []),
    );
  }
  const olay = (o) => {
    if (o.t === "gitti") gidenCiz(o.mesajlar, o.araclar);
    if (o.t === "istek") ekle("istek", el("b", "Model bir araç istiyor"), el("code", `${o.ad}(${o.bilgiler})`));
    if (o.t === "sonuc") ekle("arac-sonucu", el("b", "Aracın sonucu"), el("span", o.metin));
    if (o.t === "cevap") ekle("cevap", o.metin || "Model boş cevap döndürdü.");
  };
  /* Kodda çalışan satırı işaretler: "# 1." yorumu ve altındaki satır. */
  async function satir(n) {
    for (const e of kodYeri.querySelectorAll(".calisan-satir")) e.classList.remove("calisan-satir");
    if (!n) return;
    const l = [...(bolumler[adim - 1]?.querySelector(".kod-satirlar").children || [])],
      i = l.findIndex((e) => e.textContent.trim().startsWith(`# ${n}.`));
    if (i < 0) return;
    l.slice(i, i + 2).forEach((e) => e.classList.add("calisan-satir"));
    const r = l[i].getBoundingClientRect(),
      g = kodYeri.getBoundingClientRect();
    if (r.top < g.top + 20 || r.bottom > g.bottom - 60)
      kodYeri.scrollTo({ top: kodYeri.scrollTop + r.top - g.top - g.height / 3, behavior: "smooth" });
    await new Promise((t) => setTimeout(t, azHareket() ? 0 : 700));
  }
  async function calistir(metin) {
    if (iptal || !metin.trim()) return;
    const bu = (iptal = new AbortController());
    liste.querySelector(".dongu-not")?.remove();
    if (adim > 2) liste.replaceChildren();
    ekle("kisi", metin);
    girdi.value = "";
    yolla.disabled = true;
    const yedek = [...hafiza];
    try {
      const sor = (mesajlar, araclar) => {
        kok.classList.add("bekliyor");
        return modeleSor(mesajlar, araclar, { iptal: bu.signal }).finally(() => kok.classList.remove("bekliyor"));
      };
      const kart = sorKur(liste, bu.signal),
        onay = async (ad, bilgiler) => (await kart.onay({ ad, arg: bilgiler, agent: "Agent" })).onay;
      const mesajlar = await donguKos({ adim, metin: metin.trim(), hafiza, sor, onay, satir, olay });
      if (bu.signal.aborted) return;
      if (adim === 2 || adim === 4) gidenCiz(mesajlar, adim === 4 ? ARACLAR : undefined);
      if (adim === 2 || adim === 4) gidenBaslik.textContent = `Hafıza: ${mesajlar.length} mesaj`;
      // Açıklama, adımın gösterdiği şey ekranda görününce çıkar.
      if (metin === ADIMLAR[adim - 1].dene.at(-1)) ekle("dongu-not", ADIMLAR[adim - 1].sonra);
    } catch (e) {
      hafiza = yedek;
      if (e.name !== "AbortError") ekle("uyari", ikon("uyari"), el("span", e.message));
    } finally {
      if (iptal === bu) {
        iptal = null;
        yolla.disabled = false;
        setTimeout(() => !iptal && satir(0), 1500);
      }
    }
  }
  function sec(n) {
    iptal?.abort();
    iptal = null;
    yolla.disabled = false;
    adim = sonAdim = n;
    hafiza = [];
    satir(0);
    adimlar.replaceChildren(
      ...ADIMLAR.map((a, i) =>
        el(
          "li",
          el(
            "button" + (i + 1 < n ? ".gecti" : ""),
            { type: "button", "aria-current": i + 1 === n ? "step" : null, onclick: () => sec(i + 1) },
            el("span.adim-no", String(i + 1)),
            el("span", a.ad),
          ),
        ),
      ),
    );
    anlat.textContent = ADIMLAR[n - 1].anlat;
    liste.replaceChildren();
    gidenCiz([]);
    oneriler.replaceChildren(
      ...ADIMLAR[n - 1].dene.map((m) => el("button.oneri", { type: "button", onclick: () => calistir(m) }, m)),
    );
    altDugme.replaceChildren(
      ...(n < 4
        ? [dugme(`Sıradaki adım: ${ADIMLAR[n].ad}`, "ikincil", () => sec(n + 1), "sag")]
        : agentBul("lojistik")
          ? [dugme("Aynı döngü Sipariş asistanında", "ikincil", () => duragaGit("agent/lojistik"), "sag")]
          : []),
    );
    bolumler.forEach((b, i) => {
      b.hidden = i + 1 > n;
      b.classList.toggle("eski", i + 1 < n);
    });
    const b = bolumler[n - 1];
    if (b) kodYeri.scrollTo({ top: n === 1 ? 0 : b.offsetTop - kodYeri.offsetTop - 8, behavior: "smooth" });
  }
  const form = el(
    "form.dongu-form",
    {
      onsubmit: (e) => {
        e.preventDefault();
        calistir(girdi.value);
      },
    },
    girdi,
    yolla,
  );
  const kok = el(
    ".dongu",
    adimlar,
    el(
      ".dongu-ic",
      el("section.kod-panel", { "aria-label": "Kod" }, kodYeri),
      el(
        "section.dongu-dene",
        { "aria-label": "Dene" },
        anlat,
        el(".dongu-kutu", oneriler, form),
        liste,
        altDugme,
        el(".dongu-hafiza", gidenBaslik, giden),
      ),
    ),
    yolSeridi("dongu"),
  );
  yaziBoyu(kok, 0);
  dosyaAl().then(
    (metin) => {
      const { bas, adimlar: a } = donguBol(metin),
        cizgi = (s) => el("pre.kod-satirlar", renklendir(s).map(satirCiz));
      bolumler = a.map((s, i) => el(".kod-bolum.dongu-bolum", el("h3", `${i + 1}. ${ADIMLAR[i].ad}`), cizgi(s)));
      kodYeri.replaceChildren(
        el("details.kod-bolum", el("summary", "Bağlantı", ikon("asagi")), cizgi(bas)),
        ...bolumler,
      );
      sec(adim);
    },
    (e) => bildir(e.message),
  );
  sec(adim);
  kok.sol = [ikon("kod"), kodSecici("dongu")];
  kok.eylem = [
    ikonDugme("Yazıyı küçült", "eksib", () => yaziBoyu(kok, -1), "simge.yalniz-pc"),
    ikonDugme("Yazıyı büyüt", "artib", () => yaziBoyu(kok, 1), "simge.yalniz-pc"),
    dugme("Colab'da aç", "ikincil", colabPenceresi, "ayri"),
  ];
  kok.birak = () => iptal?.abort();
  // Başka bir yerde değişiklik olunca adım ve konuşma sıfırlanmaz.
  kok.tazele = () => true;
  kodAdiAl("dongu");
  return kok;
}
