/* Vitrin, geçmiş, MCP bağlantısı ve eğitmen ekranı. */
import {
  agentBul,
  akisBul,
  alan,
  avatar,
  benYaz,
  bildir,
  dugme,
  durum,
  el,
  eminMisin,
  ikon,
  ikonDugme,
  iskelet,
  iste,
  pencere,
  yay,
  zaman,
} from "./ortak.js";
import { LOGOLAR } from "./ikonlar.js";
import { izKur } from "./sohbet.js";
import { ADIMLAR } from "./paneller.js";

const yukle = (kap, is) => {
  is().catch((e) => kap.replaceChildren(el("p.uyari", ikon("uyari"), el("span", e.message))));
  return kap;
};
const ust = (b, a, ...d) =>
  el("header.sayfa-ust", el("div", el("h1", b), a && el("p", a)), d.length > 0 && el(".dugmeler", d));

export function vitrin() {
  const liste = el(".vitrin-izgara", iskelet(3, "kart")),
    kok = el(
      ".sayfa",
      ust("Vitrin", "Sınıfta paylaşılan agent'lar ve akışlar. Beğendiğini kopyala, kendine göre değiştir."),
      liste,
    );
  const ciz = async () => {
    const l = await iste("api/vitrin");
    if (!l.length)
      return liste.replaceChildren(
        el(".bos", ikon("vitrin"), el("p", "Henüz paylaşım yok. Bir agent'ı ya da akışı açıp paylaş simgesine bas.")),
      );
    const kopyala = (v) => async () => {
      try {
        const r = await iste("api/vitrin/" + v.id, { method: "POST", govde: {} });
        benYaz(r.ben);
        location.hash = "#/" + r.hedef.replace(":", "/");
        bildir("Kopyalandı, artık senin.");
      } catch (e) {
        bildir(e.message);
      }
    };
    const kendi = (v) => {
      const [t, i] = (v.hedef || "").split(":");
      return (t === "akis" ? akisBul(i) : agentBul(i)) && "#/" + t + "/" + i;
    };
    const kaldir = (v) =>
      ikonDugme("Vitrinden kaldır", "cop", async () => {
        if (
          !(await eminMisin(
            "Vitrinden kaldırılsın mı?",
            `"${v.ad}" artık sınıfta görünmez. Kopyalayanların kopyası kalır.`,
            "Kaldır",
          ))
        )
          return;
        await iste("api/vitrin/" + v.id, { method: "DELETE" }).catch((e) => bildir(e.message));
        ciz();
      });
    liste.replaceChildren(
      ...l.map((v) =>
        el(
          "article.vitrin-kart.gir" + (v.benim ? ".benim" : ""),
          avatar(v, "buyuk"),
          el(
            "div",
            el("h2", v.ad, v.benim && el("span.rozet", "Senin paylaşımın")),
            el(
              "small",
              `${v.sahip}, ${v.tur === "akis" ? "akış" : v.agentlar.length > 1 ? "agent ekibi" : "agent"}, ${zaman(v.zaman)}${v.kopya ? `, ${v.kopya} kez kopyalandı` : ""}`,
            ),
            el("p", v.aciklama),
            el(
              "p.soluk",
              v.adimlar
                ? "Adımlar: " + v.adimlar.join(", ")
                : v.agentlar.length > 1
                  ? "Ekip: " +
                    v.agentlar
                      .slice(1)
                      .map((a) => a.ad)
                      .join(", ")
                  : v.agentlar[0]?.araclar.length
                    ? "Araçlar: " + v.agentlar[0].araclar.join(", ")
                    : "Araç kullanmıyor",
            ),
            v.benim && el("p.soluk", "Sınıftaki herkes bunu kendi alanına kopyalayabilir."),
          ),
          el(
            ".dugmeler",
            v.benim
              ? kendi(v) && el("a.ikincil", { href: kendi(v) }, ikon("sag"), el("span", "Aç"))
              : dugme("Kendime kopyala", "ana", kopyala(v), "kopya"),
            (v.benim || durum.ben.rol === "egitmen") && kaldir(v),
          ),
        ),
      ),
    );
  };
  return yukle(kok, ciz) && kok;
}

const DURUM = { bitti: "bitti", red: "reddedildi", durdu: "durduruldu", hata: "hata" };
export function gecmis(id) {
  if (!id)
    return el(
      ".sayfa",
      ust("Son çalışmalar", "Son 40 sohbetin ve akışın. Yalnızca sen görürsün."),
      durum.ben.kayitlar.length
        ? el(
            ".gecmis",
            durum.ben.kayitlar.map((k) =>
              el(
                "a.satir",
                { href: "#/gecmis/" + k.id },
                avatar(
                  k.tur === "asistan"
                    ? { ikon: "sihir" }
                    : k.tur === "akis"
                      ? akisBul(k.hedef) || { ikon: "akis" }
                      : agentBul(k.hedef),
                ),
                el("span.satir-yazi", el("b", k.baslik || k.ad), el("small", k.ad)),
                el(
                  "span.satir-son",
                  el("span", zaman(k.zaman)),
                  el("small" + (k.durum === "bitti" ? "" : ".olumsuz"), DURUM[k.durum] || ""),
                ),
              ),
            ),
          )
        : el(".bos", ikon("saat"), el("p", "Bir agent ya da akış çalıştırınca burada listelenir.")),
    );
  const govde = el(".gecmis-detay", iskelet(4));
  yukle(govde, async () => {
    const k = await iste("api/kayit/" + encodeURIComponent(id)),
      iz = el("ol.iz");
    izKur(iz, k.ogeler, { topla: k.tur !== "akis" });
    const devam = k.tur === "sohbet" && k.mesajlar.length && agentBul(k.hedef);
    govde.replaceChildren(
      ust(
        k.ad,
        `${new Date(k.zaman).toLocaleString("tr-TR")}, ${(k.sure / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn, ${k.token.toLocaleString("tr-TR")} token`,
        devam &&
          dugme(
            "Sohbete devam et",
            "ana",
            () => {
              durum.devam = k;
              location.hash = "#/agent/" + k.hedef;
            },
            "sohbet",
          ),
        k.tur === "akis" &&
          akisBul(k.hedef) &&
          dugme("Akışı aç", "ikincil", () => (location.hash = "#/akis/" + k.hedef), "akis"),
        ikonDugme("Çalışmayı sil", "cop", async () => {
          if (!(await eminMisin("Çalışma silinsin mi?", "Bu kayıt kalıcı olarak silinir."))) return;
          await iste("api/kayit/" + k.id, { method: "DELETE" });
          durum.ben.kayitlar = durum.ben.kayitlar.filter((x) => x.id !== k.id);
          location.hash = "#/gecmis";
        }),
      ),
      iz,
    );
  });
  return el(".sayfa", el("a.geri.yazili", { href: "#/gecmis" }, ikon("sol"), "Son çalışmalar"), govde);
}

/* MCP: kişiye özel adres ve istemciye tek tıkla bağlanma. Adres anahtarı içerir, sunucuda yalnızca özeti durur. */
function logo(ad) {
  const [renk, d] = LOGOLAR[ad],
    N = "http://www.w3.org/2000/svg",
    s = document.createElementNS(N, "svg"),
    p = document.createElementNS(N, "path");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", "logo");
  s.setAttribute("aria-hidden", "true");
  p.setAttribute("d", d);
  p.setAttribute("fill", renk || "currentColor");
  s.append(p);
  return s;
}
export function mcpSayfasi() {
  const temel = new URL("mcp", location.origin + "/").href,
    adresYeri = el(".mcp-adres"),
    istemciler = el(".istemciler");
  let anahtar = null;
  const kopyala = async (metin, mesaj) => {
    try {
      await navigator.clipboard.writeText(metin);
      bildir(mesaj);
    } catch {
      bildir("Kopyalanamadı, metni seçerek kopyala.");
    }
  };
  const ISTEMCI = [
    [
      "claude",
      "Claude",
      "claude.ai ve Claude masaüstü. Bağlayıcılar sayfasında Ekle, sonra Özel bağlayıcı ekle'yi seç ve adresi yapıştır.",
      (a) =>
        el(
          "a.ana-dugme",
          {
            href: "https://claude.ai/customize/connectors",
            target: "_blank",
            rel: "noopener noreferrer",
            onclick: () => kopyala(a, "Adres kopyalandı. Claude'da Özel bağlayıcı ekle'ye yapıştır."),
          },
          el("span", "Adresi kopyala, Claude'u aç"),
        ),
    ],
    [
      "claude",
      "Claude Code",
      "Terminalde bu komutu çalıştır, sonra Claude'a stüdyoda ne değişsin istediğini yaz.",
      (a) =>
        dugme(
          "Komutu kopyala",
          "ikincil",
          () => kopyala(`claude mcp add --transport http studyo ${a}`, "Komut kopyalandı. Terminalde çalıştır."),
          "kopya",
        ),
    ],
    [
      "vscode",
      "VS Code",
      "GitHub Copilot sohbetinde, agent modunda stüdyonun araçları görünür.",
      (a) =>
        el(
          "a.ikincil",
          {
            href: "vscode:mcp/install?" + encodeURIComponent(JSON.stringify({ name: "studyo", type: "http", url: a })),
          },
          el("span", "VS Code'a ekle"),
        ),
    ],
    [
      "cursor",
      "Cursor",
      "Cursor açılır ve sunucuyu eklemek için onay ister.",
      (a) =>
        el(
          "a.ikincil",
          {
            href:
              "cursor://anysphere.cursor-deeplink/mcp/install?name=studyo&config=" +
              encodeURIComponent(btoa(JSON.stringify({ url: a }))),
          },
          el("span", "Cursor'a ekle"),
        ),
    ],
  ];
  function ciz(yeni) {
    const a = anahtar && `${temel}/${anahtar}`;
    adresYeri.replaceChildren(
      ...(a
        ? [
            el(
              ".adres-satir",
              el("code", a),
              ikonDugme("Adresi kopyala", "kopya", () => kopyala(a, "Adres kopyalandı.")),
            ),
            el(
              "p.soluk",
              "Adres yalnızca şimdi görünür. Bilen herkes çalışma alanını değiştirebilir, kimseyle paylaşma.",
            ),
            dugme("Yeni adres oluştur", "baglanti", uret),
          ]
        : [
            el(
              "p",
              durum.ben.mcpVar
                ? "Daha önce bir adres oluşturdun. Güvenlik için saklanmadığından görünmüyor; yenisini oluşturursan eskisi çalışmaz."
                : "Bağlanmak için önce sana özel bir adres oluştur.",
            ),
            dugme(durum.ben.mcpVar ? "Yeni adres oluştur" : "Adres oluştur", "ana", uret, "anahtar"),
          ]),
    );
    if (yeni) {
      adresYeri.classList.remove("gir");
      void adresYeri.offsetWidth;
      adresYeri.classList.add("gir");
    }
    istemciler.classList.toggle("pasif", !a);
    istemciler.replaceChildren(
      ...ISTEMCI.map(([l, ad, aciklama, eylem]) =>
        el(
          "article.istemci",
          el(".istemci-ust", el("span.logo-kap", logo(l)), el("b", ad)),
          el("p", aciklama),
          a ? eylem(a) : el("button.ikincil", { type: "button", disabled: true }, "Önce adres oluştur"),
        ),
      ),
    );
  }
  async function uret() {
    if (
      durum.ben.mcpVar &&
      !(await eminMisin("Yeni adres oluşturulsun mu?", "Eski adresle kurulan bağlantılar çalışmaz.", "Oluştur"))
    )
      return;
    try {
      anahtar = (await iste("api/mcp-anahtar", { method: "POST", govde: {} })).anahtar;
      durum.ben.mcpVar = true;
      ciz(true);
      bildir("Adresin hazır.");
    } catch (e) {
      bildir(e.message);
    }
  }
  ciz();
  const araclar = el(
    "details.arac-grup",
    el("summary", "Sunucunun araçları", el("small", String(durum.sozluk.komutlar.length))),
    el(
      ".komutlar",
      durum.sozluk.komutlar.map((k) =>
        el("div", el("b", k.ad), el("p", k.aciklama), k.siler && el("small", "Asistan önce sana sorar")),
      ),
    ),
  );
  return el(
    ".sayfa.mcp",
    ust(
      "MCP ile bağlan",
      "Arayüz asistanı bu ekranı MCP araçlarıyla değiştirir. Claude, VS Code ya da Cursor'u bağlarsan onlar da aynı araçlarla senin alanında çalışır.",
    ),
    el("section.mcp-adim", el("h2", el("span.adim-no", "1"), "Kişisel adresin"), adresYeri),
    el("section.mcp-adim", el("h2", el("span.adim-no", "2"), "Kullandığın uygulamayı seç"), istemciler),
    el(
      "section.mcp-adim",
      el("h2", "Nasıl çalışır?"),
      el(
        ".mcp-sema",
        [
          ["sihir", "İstemci", "Arayüz asistanı, Claude, VS Code"],
          ["fis", "MCP sunucusu", "Araçları listeler, her isteği denetler"],
          ["palet", "Çalışma alanın", "Tema, sayfalar, agent'lar, akışlar"],
        ].map(([i, b, a]) => el("div", el("span.karo.buyuk", ikon(i)), el("b", b), el("small", a))),
      ),
    ),
    araclar,
  );
}

export function sinif() {
  const kok = el(".sayfa"),
    say = el(".sinif-ozet", iskelet(2)),
    tablo = el(".tablo-kap"),
    metin = el("input", {
      maxlength: 240,
      placeholder: "Herkesin ekranında görünür",
      value: durum.canli.duyuru?.metin || "",
    });
  const yolla = async (yol, govde) => {
    try {
      const r = await iste("api/sinif/" + yol, { method: "POST", govde });
      await ciz();
      yay("durum");
      return r;
    } catch (e) {
      bildir(e.message);
    }
  };
  const durdurDugme = el("button.ikincil", { type: "button" });
  async function ciz() {
    const s = await iste("api/sinif"),
      k = s.kisiler.filter((x) => x.rol !== "egitmen"),
      canli = k.filter((x) => Date.now() - x.son < 300_000).length;
    durdurDugme.replaceChildren(ikon(s.duraklat ? "oynat" : "dur"), s.duraklat ? "Modeli aç" : "Modeli durdur");
    durdurDugme.onclick = () => yolla("duraklat", { duraklat: !s.duraklat });
    durdurDugme.classList.toggle("uyarili", s.duraklat);
    say.replaceChildren(
      el(
        "p.buyuk-yazi",
        `${k.length} kişi, ${canli} tanesi son beş dakikada çalıştı. ${s.kullanilan.toLocaleString("tr-TR")} / ${s.toplam.toLocaleString("tr-TR")} model isteği kullanıldı.`,
      ),
      el(
        "ol.ilerleme",
        ADIMLAR.map(([id, ad]) => {
          const n = k.filter((x) => x.ilerleme.includes(id)).length,
            c = el("i");
          c.style.width = (k.length ? (n / k.length) * 100 : 0) + "%";
          return el("li", el("span", ad), el("span.cubuk", c), el("b", `${n} / ${k.length}`));
        }),
      ),
    );
    tablo.replaceChildren(
      el(
        "table",
        el(
          "thead",
          el(
            "tr",
            ["Kullanıcı", "Tamamlanan", "İstek", "Son işlem", ""].map((x) => el("th", { scope: "col" }, x)),
          ),
        ),
        el(
          "tbody",
          k
            .sort((a, b) => b.son - a.son)
            .map((x) =>
              el(
                "tr",
                el("td", x.ad),
                el("td", `${ADIMLAR.filter(([i]) => x.ilerleme.includes(i)).length} / ${ADIMLAR.length}`),
                el("td", String(x.istek)),
                el("td", zaman(x.son)),
                el(
                  "td",
                  dugme("Yeni şifre", "baglanti", async () => {
                    if (
                      !(await eminMisin(
                        "Yeni şifre verilsin mi?",
                        `${x.ad} açık oturumlarından çıkar ve yeni şifreyle girer.`,
                        "Şifre üret",
                      ))
                    )
                      return;
                    const r = await yolla("sifre", { ad: x.ad });
                    if (r)
                      pencere(
                        "Yeni şifre",
                        [
                          el("p", `${x.ad} için:`),
                          el("p.sifre", r.parola),
                          el("p.soluk", "Pencereyi kapatınca bir daha görünmez."),
                        ],
                        [["Tamam", "ana"]],
                      );
                  }),
                ),
              ),
            ),
        ),
      ),
    );
  }
  kok.append(
    ust("Sınıf", "Katılımcıların ilerlemesi. Sohbetlerini ve agent'larını göremezsin.", durdurDugme),
    el(
      "form.duyuru-yaz",
      {
        onsubmit: async (e) => {
          e.preventDefault();
          if (await yolla("duyuru", { metin: metin.value }))
            bildir(metin.value.trim() ? "Duyuru gönderildi." : "Duyuru kaldırıldı.");
        },
      },
      alan("Duyuru", metin),
      el("button.ana", { type: "submit" }, ikon("megafon"), "Gönder"),
      dugme("Kaldır", "ikincil", () => {
        metin.value = "";
        yolla("duyuru", { metin: "" });
      }),
    ),
    say,
    tablo,
  );
  yukle(say, ciz);
  const z = setInterval(() => {
    if (!kok.isConnected) return clearInterval(z);
    if (!document.hidden) ciz().catch(() => {});
  }, 5000);
  return kok;
}
