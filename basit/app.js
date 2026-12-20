/* Arayüz. Kullanıcıdan, modelden ve paylaşım linkinden gelen her metin
   textContent ile yazılır; HTML olarak yorumlanmaz. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (etiket, sinif, ...icerik) => {
    const e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    e.append(...icerik.filter((x) => x != null));
    return e;
  };
  const DEPO = "agent-studyosu-v1",
    MAKS_ADIM = 12;
  const oku = (d, k) => {
    try {
      return d.getItem(k);
    } catch {
      return null;
    }
  };
  const yaz = (d, k, v) => {
    try {
      v == null ? d.removeItem(k) : d.setItem(k, v);
    } catch {
      /* gizli pencerede depolama kapalı olabilir */
    }
  };

  const ilk = (v) => ({
    ad: v.ajan.ad,
    rol: v.ajan.rol,
    talimat: v.ajan.talimat,
    bilgi: v.bilgi || "",
    gorevNo: 0,
    gorev: v.gorevler[0].metin,
    araclar: Object.fromEntries(v.araclar.map((a) => [a.ad, { acik: true, onay: !!a.onay }])),
  });
  /* Depodan ya da linkten gelen kaydı yalnızca bilinen alanlarla geri kurar. */
  function temizle(v, k) {
    const d = ilk(v);
    if (!k || typeof k !== "object") return d;
    const m = (x, n, y) => (typeof x === "string" ? x.slice(0, n) : y);
    d.ad = m(k.ad, 60, d.ad);
    d.rol = m(k.rol, 1500, d.rol);
    d.talimat = m(k.talimat, 4000, d.talimat);
    d.bilgi = m(k.bilgi, 4000, d.bilgi);
    d.gorev = m(k.gorev, 6000, d.gorev);
    d.gorevNo = v.gorevler.findIndex((g) => g.metin === d.gorev);
    for (const a in d.araclar)
      if (k.araclar?.[a]) d.araclar[a] = { acik: k.araclar[a].acik !== false, onay: !!k.araclar[a].onay };
    return d;
  }

  let kayit = {};
  try {
    kayit = JSON.parse(oku(localStorage, DEPO)) || {};
  } catch {
    /* bozuk kayıt yok sayılır */
  }
  const ajanlar = Object.fromEntries(VAKALAR.map((v) => [v.id, temizle(v, kayit[v.id])]));
  let vaka = VAKALAR[0],
    anahtar = oku(sessionStorage, "anahtar"),
    modeller = [],
    model = oku(sessionStorage, "model"),
    kontrol = null,
    saglayici = oku(sessionStorage, "saglayici") === "oda" ? "oda" : "gemini",
    kaynak = "gemini",
    oda = null;
  try {
    modeller = JSON.parse(oku(sessionStorage, "modeller")) || [];
  } catch {
    /* yok */
  }
  if (saglayici === "gemini" && !modeller.length) anahtar = null;
  const a = () => ajanlar[vaka.id];
  let misafir = null; // paylaşılan link açıkken o vakadaki kendi kaydının üzerine yazılmaz
  const kaydet = () =>
    yaz(localStorage, DEPO, JSON.stringify(misafir ? { ...ajanlar, [misafir.id]: misafir.kendi } : ajanlar));
  let bildirimSaati;
  const bildir = (m) => {
    $("bildirim").textContent = m;
    $("bildirim").classList.add("acik");
    clearTimeout(bildirimSaati);
    bildirimSaati = setTimeout(() => $("bildirim").classList.remove("acik"), 2600);
  };

  /* ---- çizim ---- */
  function sektorler() {
    $("sektorler").replaceChildren(
      ...VAKALAR.map((v) => {
        const b = el("button", "", v.sektor);
        b.setAttribute("aria-current", v === vaka);
        b.onclick = () => {
          if (v === vaka) return;
          birak();
          vaka = v;
          ciz();
          b.scrollIntoView?.({ inline: "nearest", block: "nearest" });
        };
        return b;
      }),
    );
  }
  function araclar() {
    $("araclar").replaceChildren(
      ...vaka.araclar.map((t) => {
        const d = a().araclar[t.ad];
        const kutu = (yazi, alan) => {
          const i = el("input");
          i.type = "checkbox";
          i.checked = d[alan];
          i.disabled = alan === "onay" && !d.acik;
          i.setAttribute("aria-label", `${t.ad}: ${yazi}`);
          i.onchange = () => {
            d[alan] = i.checked;
            kaydet();
            araclar();
          };
          return el("label", "", i, yazi);
        };
        return el(
          "div",
          "arac" + (d.acik ? "" : " kapali"),
          el("div", "arac-ad", t.ad),
          el("p", "", t.aciklama),
          el("div", "secenekler", kutu("Açık", "acik"), kutu("Önce bana sor", "onay")),
        );
      }),
    );
    const n = vaka.araclar.filter((t) => a().araclar[t.ad].acik).length;
    $("adimBilgi").textContent = `${n} araç açık, en fazla ${MAKS_ADIM} adım`;
  }
  const sistem = () => {
    $("sistemMetni").textContent =
      Agent.sistemMetni(a()) +
      "\n\nAçık araçlar: " +
      (vaka.araclar
        .filter((t) => a().araclar[t.ad].acik)
        .map((t) => t.ad)
        .join(", ") || "yok");
  };
  function gorevDurumu() {
    const demoYok = !anahtar && !vaka.bilgiVar && a().gorevNo < 0;
    $("gorevNotu").hidden = !demoYok;
    $("gorevNotu").textContent =
      "Kendi yazdığın görev canlı mod ister. Demo modunda yukarıdaki hazır görevlerden birini seç.";
    $("calistir").disabled = demoYok || !!kontrol;
    $("calistir").hidden = !!kontrol;
    $("durdur").hidden = !kontrol;
    [...$("gorevler").children].forEach((b, i) => b.setAttribute("aria-pressed", i === a().gorevNo));
  }
  function mod() {
    document.body.classList.toggle("canli", !!anahtar);
    $("modAd").textContent = anahtar ? "Canlı mod" : "Demo modu";
    $("modAlt").textContent = anahtar ? (saglayici === "oda" ? "Workshop modeli" : model) : "Canlıya geç";
    $("demoNotu").hidden = !!anahtar;
    $("modelAlani").hidden = !anahtar || saglayici === "oda" || kaynak === "oda";
    $("demoyaDon").hidden = !anahtar;
    $("model").replaceChildren(
      ...modeller.map((m) => {
        const o = el("option", "", m + (/flash-lite/.test(m) ? " (önerilen)" : " (günlük sınırı düşük)"));
        o.value = m;
        o.selected = m === model;
        return o;
      }),
    );
    gorevDurumu();
  }
  function ciz() {
    const d = a();
    sektorler();
    $("vakaBaslik").textContent = vaka.baslik;
    $("vakaOzet").textContent = vaka.ozet;
    $("ajanAd").value = d.ad;
    $("ajanRol").value = d.rol;
    $("ajanTalimat").value = d.talimat;
    $("ajanBilgi").value = d.bilgi;
    $("bilgiAlani").hidden = !vaka.bilgiVar;
    $("gorev").value = d.gorev;
    $("gorevler").replaceChildren(
      ...vaka.gorevler.map((g, i) => {
        const b = el("button", "", g.ad);
        b.onclick = () => {
          d.gorevNo = i;
          d.gorev = g.metin;
          $("gorev").value = g.metin;
          kaydet();
          gorevDurumu();
        };
        return b;
      }),
    );
    $("dene").replaceChildren(...vaka.dene.map((x) => el("li", "", x)));
    $("iz").replaceChildren();
    araclar();
    sistem();
    mod();
  }
  const sekme = (s) => {
    document.body.dataset.sekme = s;
    document.querySelectorAll(".alt-sekme button").forEach((b) => b.setAttribute("aria-current", b.dataset.git === s));
  };

  /* ---- çalıştırma ---- */
  const deger = (v) =>
    Array.isArray(v)
      ? v.length
        ? v.map(deger).join("\n")
        : "boş"
      : v && typeof v === "object"
        ? Object.entries(v)
            .map(([k, x]) => `${k}: ${deger(x)}`)
            .join(", ")
        : typeof v === "boolean"
          ? v
            ? "evet"
            : "hayır"
          : String(v);
  const liste = (o) => {
    const dl = el("dl");
    for (const [k, v] of Object.entries(o || {})) dl.append(el("dt", "", k), el("dd", "", deger(v)));
    return dl;
  };
  const ekle = (sinif, ...c) => {
    const l = el("li", sinif, ...c);
    $("iz").append(l);
    l.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    return l;
  };
  const bekleyen = () => $("iz").querySelector(".bekle")?.remove();

  function sor(govde, dugmeler, odak) {
    return new Promise((coz) => {
      const satir = ekle(
        "sor",
        ...govde,
        el(
          "div",
          "dugmeler",
          ...dugmeler.map(([yazi, sinif, al]) => {
            const b = el("button", sinif, yazi);
            b.onclick = () => bitir(al());
            return b;
          }),
        ),
      );
      const iptal = () => bitir(null);
      const sinyal = kontrol.signal;
      function bitir(v) {
        sinyal.removeEventListener("abort", iptal);
        satir.remove();
        coz(v);
      }
      sinyal.addEventListener("abort", iptal);
      (odak || satir.querySelector("button")).focus({ preventScroll: true });
      satir.scrollIntoView?.({ block: "center", behavior: "smooth" });
    });
  }

  async function calistir() {
    if (kontrol) return;
    const benim = (kontrol = new AbortController()),
      demo = anahtar ? null : vaka.gorevler[Math.max(0, a().gorevNo)].demo,
      kartlar = {};
    $("iz").replaceChildren();
    gorevDurumu();
    sekme("calistir");
    ekle(
      "not",
      demo
        ? "Demo modu: adımlar kayıtlı, model çağrılmıyor. Araçlar gerçekten çalışıyor."
        : `Canlı mod: ${saglayici === "oda" ? "workshop modeli" : model}`,
    );
    const olay = (o) => {
      if (benim.signal.aborted) return;
      bekleyen();
      if (o.tur === "bekliyor") ekle("bekle", `Model düşünüyor (${o.adim}. tur)`);
      else if (o.tur === "sira")
        ekle("bekle", `Dakikalık sınır doldu, ${o.sn} saniye sonra kendiliğinden devam edecek`);
      else if (o.tur === "dusunce") ekle("dusunce", o.metin);
      else if (o.tur === "arac")
        kartlar[o.no] = ekle("cagri", el("div", "", el("b", "", o.ad), " aracını çağırdı"), liste(o.arg));
      else if (o.tur === "kapali") ekle("uyari", `${o.ad} aracı kapalı, agent bu bilgiye ulaşamadı.`);
      else if (o.tur === "onay") {
        const k = Object.values(kartlar).at(-1);
        k?.append(
          el("div", "karar" + (o.onay ? "" : " red"), o.onay ? "Onayladın" : "Reddettin" + (o.not ? `: ${o.not}` : "")),
        );
      } else if (o.tur === "sonuc") {
        const d = liste(o.sonuc);
        d.className = "donen" + (o.sonuc.hata || o.sonuc.reddedildi ? " hata" : "");
        if (!o.sonuc.reddedildi) kartlar[o.no].append(d);
      } else if (o.tur === "cevap") ekle("cevap", el("h4", "", "Sonuç"), o.metin.replace(/\*\*(.+?)\*\*/g, "$1"));
      else if (o.tur === "sinir") ekle("uyari", `Agent ${o.adim} adımda bitiremedi ve durduruldu.`);
    };
    try {
      const s = await Agent.calistir({
        vaka,
        ajan: { ...a(), maksAdim: MAKS_ADIM },
        gorev: a().gorev,
        bilgi: a().bilgi,
        demo,
        saglayici,
        anahtar,
        model,
        olay,
        iptal: benim.signal,
        bekle: (ms, zorunlu) =>
          new Promise((r) => setTimeout(r, !zorunlu && matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : ms)),
        onayIste: async ({ ad, arg }) => {
          const n = el("input");
          n.placeholder = "Reddedersen nedenini yaz (isteğe bağlı)";
          n.maxLength = 300;
          n.setAttribute("aria-label", "Ret nedeni");
          return (
            (await sor(
              [el("h4", "", `Agent ${ad} aracını çalıştırmak istiyor`), liste(arg), n],
              [
                ["Onayla", "", () => ({ onay: true })],
                ["Reddet", "red", () => ({ onay: false, not: n.value.trim() })],
              ],
            )) || { onay: false }
          );
        },
        soruSor: async (soru) => {
          const n = el("input");
          n.maxLength = 600;
          n.value = vaka.gorevler[a().gorevNo]?.soruCevabi || "";
          n.setAttribute("aria-label", "Cevabın");
          n.onkeydown = (e) => {
            if (e.key === "Enter") n.closest(".sor").querySelector("button").click();
          };
          return (
            (await sor(
              [
                el("h4", "", vaka.bilgiVar ? "Agent sana soruyor" : "Agent müşteriye soruyor, müşteri sensin"),
                el("div", "", soru),
                n,
              ],
              [["Cevapla", "", () => n.value.trim()]],
              n,
            )) || ""
          );
        },
      });
      ekle(
        "ozet",
        demo
          ? `${s.arac} araç çağrısı. Demo modunda token harcanmadı.`
          : `${s.model} model çağrısı, ${s.arac} araç çağrısı, ${s.token.toLocaleString("tr-TR")} token.`,
      );
    } catch (e) {
      bekleyen();
      if (kontrol === benim) {
        if (e.name === "AbortError") ekle("uyari", "Durdurdun.");
        else {
          if (!(e instanceof Agent.AgentHatasi)) console.error(e);
          ekle(
            "uyari",
            e instanceof Agent.AgentHatasi ? e.message : "Beklenmeyen bir hata oldu. Sayfayı yenileyip tekrar dene.",
          );
        }
      }
    } finally {
      if (kontrol === benim) {
        kontrol = null;
        gorevDurumu();
      }
    }
  }
  const durdur = () => kontrol?.abort();
  const birak = () => {
    const k = kontrol;
    kontrol = null;
    k?.abort();
  }; // ekran değişirken sessizce bırak

  /* ---- paylaşım linki ---- */
  const kodla = (o) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  const coz = (s) =>
    JSON.parse(
      new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))),
    );
  async function paylas() {
    const { gorevNo, ...d } = a(),
      link = location.href.split("#")[0] + "#a=" + kodla({ v: vaka.id, ...d });
    try {
      await navigator.clipboard.writeText(link);
      bildir("Link kopyalandı. Anahtarın linkte yer almaz.");
    } catch {
      prompt("Linki kopyala:", link);
    }
  }
  function linktenYukle() {
    const m = location.hash.match(/^#a=([\w-]{1,40000})$/);
    if (!m) return;
    try {
      const o = coz(m[1]),
        v = VAKALAR.find((x) => x.id === o.v);
      if (!v) throw 0;
      vaka = v;
      misafir = { id: v.id, kendi: ajanlar[v.id] };
      ajanlar[v.id] = temizle(v, o);
      $("paylasimNotu").textContent =
        `Paylaşılan agent açıldı: ${ajanlar[v.id].ad}. Sayfayı yenilersen kendi agent'ına dönersin.`;
      $("paylasimNotu").hidden = false;
    } catch {
      bildir("Bu link okunamadı. Tamamının kopyalandığından emin ol.");
    }
    history.replaceState(null, "", location.pathname + location.search);
  }

  /* ---- olaylar ---- */
  for (const [id, alan] of [
    ["ajanAd", "ad"],
    ["ajanRol", "rol"],
    ["ajanTalimat", "talimat"],
    ["ajanBilgi", "bilgi"],
  ])
    $(id).oninput = (e) => {
      a()[alan] = e.target.value;
      kaydet();
      sistem();
    };
  $("araclar").addEventListener("change", sistem);
  $("gorev").oninput = (e) => {
    a().gorev = e.target.value;
    a().gorevNo = vaka.gorevler.findIndex((g) => g.metin === e.target.value);
    kaydet();
    gorevDurumu();
  };
  $("sifirla").onclick = () => {
    if (!confirm("Bu agent'taki değişikliklerin silinsin mi?")) return;
    birak();
    ajanlar[vaka.id] = ilk(vaka);
    kaydet();
    ciz();
  };
  $("calistir").onclick = calistir;
  $("durdur").onclick = durdur;
  $("paylas").onclick = paylas;
  $("yardimAc").onclick = () => $("yardim").showModal();
  function kaynakSec(k) {
    kaynak = k;
    $("kaynakSec").hidden = !oda;
    $("odaAlani").hidden = k !== "oda";
    $("geminiAlani").hidden = k === "oda";
    document
      .querySelectorAll("#kaynakSec button")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.kaynak === k));
    $("gizlilik").textContent =
      k === "oda"
        ? "Yazdıkların workshop sunucusu üzerinden modele gider. Kişisel ya da gizli bilgi yazma."
        : "Anahtar yalnızca bu sekmede tutulur ve doğrudan Google'a gönderilir. Sekmeyi kapatınca silinir. Ücretsiz kullanımda kişisel ya da gizli bilgi yazma.";
    $("modDurum").textContent = "";
    mod();
  }
  document.querySelectorAll("#kaynakSec button").forEach((b) => (b.onclick = () => kaynakSec(b.dataset.kaynak)));
  $("modAc").onclick = () => {
    kaynakSec(anahtar ? saglayici : oda ? "oda" : "gemini");
    $("modPenceresi").showModal();
  };
  $("odaKodu").onkeydown = $("anahtar").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("baglan").click();
    }
  };
  $("model").onchange = (e) => {
    model = e.target.value;
    yaz(sessionStorage, "model", model);
    mod();
  };
  $("baglan").onclick = async () => {
    const odali = kaynak === "oda",
      k = $(odali ? "odaKodu" : "anahtar").value.trim();
    if (!k) {
      $("modDurum").textContent = odali ? "Önce oda kodunu yaz." : "Önce anahtarını yapıştır.";
      return;
    }
    $("baglan").disabled = true;
    $("modDurum").textContent = odali ? "Oda kodu kontrol ediliyor." : "Anahtar kontrol ediliyor.";
    try {
      if (odali) await Agent.odaDene(k);
      else {
        modeller = await Agent.modelleriGetir(k);
        model = modeller[0];
      }
      anahtar = k;
      saglayici = kaynak;
      $("anahtar").value = "";
      yaz(sessionStorage, "anahtar", k);
      yaz(sessionStorage, "saglayici", saglayici);
      yaz(sessionStorage, "modeller", JSON.stringify(modeller));
      yaz(sessionStorage, "model", model);
      mod();
      $("modPenceresi").close();
      bildir("Canlı moddasın.");
    } catch (e) {
      $("modDurum").textContent = e instanceof Agent.AgentHatasi ? e.message : "Bağlanamadı, tekrar dene.";
    } finally {
      $("baglan").disabled = false;
    }
  };
  $("demoyaDon").onclick = () => {
    durdur();
    anahtar = null;
    modeller = [];
    ["anahtar", "modeller", "model", "saglayici"].forEach((k) => yaz(sessionStorage, k, null));
    mod();
    $("modPenceresi").close();
    bildir("Demo modundasın.");
  };
  document.querySelectorAll(".alt-sekme button").forEach(
    (b) =>
      (b.onclick = () => {
        sekme(b.dataset.git);
        scrollTo(0, 0);
      }),
  );

  linktenYukle();
  ciz();
  sekme("tasarla");
  Agent.odaVarMi().then((d) => {
    oda = d?.workshop ? d : null;
  });
})();
