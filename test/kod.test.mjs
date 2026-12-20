import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import {
  agentDegisikligi,
  agentTanimi,
  akisDegisikligi,
  akisTanimi,
  BAS,
  renklendir,
  SON,
  tanimOku,
} from "../platform/kod-uret.js";
import { komutCalistir, yeniAlan } from "../kopru/komutlar.mjs";

const alan = () => ({ ad: "deneme", surum: 1, degisiklikler: [], ilerleme: {}, ...yeniAlan("deneme") });
const hata = (k, r) => assert.throws(() => tanimOku(k), r);

test("kod: platformdaki her agent ve akış Python'a çevrilip aynen geri okunur", () => {
  const k = alan();
  komutCalistir(
    k,
    "agent_guncelle",
    {
      agent: "bos",
      bilgi: 'Tırnak " ve \\ ve """ ve {süslü}\nson satır"',
      ozel_araclar: [
        {
          ad: "stok_bak",
          aciklama: "Stoğu getirir.\nİkinci satır.",
          parametreler: [{ ad: "urun", aciklama: "Ürün: adı" }],
          cevap: '{{urun}}: 14 {adet}\n"{{yok}}"',
          onay: true,
        },
        { ad: "sabit", aciklama: "x", cevap: "{a}" },
      ],
    },
    "arayuz",
  );
  for (const a of k.agentlar)
    assert.deepEqual(agentDegisikligi(tanimOku(agentTanimi(a, k.agentlar)), a, k.agentlar), {}, a.ad);
  for (const f of k.akislar)
    assert.deepEqual(akisDegisikligi(tanimOku(akisTanimi(f, k.agentlar)), f, k.agentlar), {}, f.ad);
});

test("kod: üretilen tanımı Python da aynı okur", () => {
  const k = alan(),
    a = k.agentlar.find((x) => x.id === "bos");
  a.bilgi = 'Tırnak " ve \\ ve """ ve {süslü}\nson satır"';
  a.ozel_araclar = [
    {
      ad: "stok_bak",
      aciklama: "Stok.",
      parametreler: [{ ad: "urun", aciklama: "Ürün" }],
      cevap: '{{urun}}: 14 {adet}\n"{{yok}}"',
      onay: false,
    },
  ];
  const r = JSON.parse(
    execFileSync(
      "python3",
      [
        "-c",
        "import sys,json\ng={'arac':lambda f:f}\nexec(sys.stdin.read(),g)\nprint(json.dumps([g['BILGI'],g['TALIMAT'],g['stok_bak']('Defter')]))",
      ],
      { input: agentTanimi(a, k.agentlar) },
    ),
  );
  assert.deepEqual(r, [a.bilgi, a.talimat, 'Defter: 14 {adet}\n"{{yok}}"']);
  for (const f of k.akislar)
    assert.equal(
      JSON.parse(
        execFileSync(
          "python3",
          ["-c", "import sys,json\ng={}\nexec(sys.stdin.read(),g)\nprint(json.dumps(g['ADIMLAR']))"],
          { input: akisTanimi(f, k.agentlar) },
        ),
      ).length,
      f.adimlar.length,
    );
});

test("kod: Python'da yapılan değişiklik platform komutuna döner", () => {
  const k = alan(),
    a = k.agentlar.find((x) => x.id === "bos"),
    py = agentTanimi(a, k.agentlar);
  const y =
    py.replace("EKIP = []", 'EKIP = ["Mali analist"]').replace(/ONAY = .*/, "ONAY = ['stok_bak']") +
    `\n@arac\ndef stok_bak(urun: str, adet: int) -> str:\n    """Stoğu getirir.\n\n    urun: Ürünün adı\n    """\n    return f"{urun}: {adet} adet"\n`;
  const d = agentDegisikligi(tanimOku(y), a, k.agentlar);
  assert.deepEqual(Object.keys(d).sort(), ["araclar", "baglilar", "ozel_araclar"]);
  assert.deepEqual(d.ozel_araclar, [
    {
      ad: "stok_bak",
      aciklama: "Stoğu getirir.",
      parametreler: [
        { ad: "urun", aciklama: "Ürünün adı" },
        { ad: "adet", aciklama: "adet" },
      ],
      cevap: "{{urun}}: {{adet}} adet",
      onay: true,
    },
  ]);
  assert.ok(!komutCalistir(k, "agent_guncelle", { agent: "bos", ...d }, "arayuz").hata);
  assert.equal(
    agentTanimi(
      k.agentlar.find((x) => x.id === "bos"),
      k.agentlar,
    ).includes('return f"{urun}: {adet} adet"'),
    true,
  );
  const f = k.akislar[0],
    g = akisDegisikligi(tanimOku(akisTanimi(f, k.agentlar).replace('"sipariş"', '"acil"')), f, k.agentlar);
  assert.ok(!komutCalistir(k, "akis_guncelle", { akis: f.id, ...g }, "arayuz").hata);
  assert.equal(k.akislar[0].adimlar[1].deger, "acil");
});

test("kod: hatalar satır numarasıyla ve anlaşılır döner", () => {
  hata('AD = "x"\nROL = "açık', (e) => e.satir === 2 && /Tırnak/.test(e.message));
  hata("AD = baha", /tırnak/);
  hata('ARACLAR = ["a" "b", c]', /c tanınmadı/);
  hata('L = ["a"', /\] eksik/);
  hata('@arac\ndef f(x: str):\n    return "a"', /ne işe yaradığını/);
  hata(
    '@arac\ndef f(x: str):\n    """b"""\n    y = 1\n    return "a"',
    (e) => e.satir === 4 && /örnek metin/.test(e.message),
  );
  hata('@arac\ndef f(x):\n    """b"""\n    return f"{x.upper()}"', /f-string/);
  hata("import os", /okunamadı/);
  hata("def f():\n    pass", /@arac/);
  const k = alan(),
    a = k.agentlar[0],
    py = agentTanimi(a, k.agentlar);
  assert.throws(() => agentDegisikligi(tanimOku(py.replace(/EKIP = .*/, 'EKIP = ["yok"]')), a, k.agentlar), /yok/);
  assert.throws(() => agentDegisikligi(tanimOku(py.replace(/^ROL.*$/m, "")), a, k.agentlar), /ROL satırı eksik/);
  for (let n = 0; n < py.length; n += 7)
    try {
      tanimOku(py.slice(0, n));
    } catch (e) {
      assert.equal(e.constructor.name, "KodHatasi", e.stack);
    } // yarım yazılmış kod çökertmez
});

test("kod: Python dosyalarında tanım işaretleri ve adım numaraları yerinde, renklendirme metni bozmaz", async () => {
  for (const ad of ["agent_python", "agent_langchain", "agent_mcp", "agent_a2a", "akis_python", "akis_langgraph"]) {
    const s = await readFile(new URL(`../kod/${ad}.py`, import.meta.url), "utf8");
    assert.ok(s.split(BAS + "\n").length === 2 && s.split(SON + "\n").length === 2, ad);
    assert.equal(
      renklendir(s)
        .map((l) => l.map((x) => x[1]).join(""))
        .join("\n"),
      s,
    );
    tanimOku(s.split(BAS + "\n")[1].split(SON)[0]);
  }
  const p = await readFile(new URL("../kod/agent_python.py", import.meta.url), "utf8");
  for (const x of ["# 1.", "# 2.", "# 3.", "# 4.", "# 5.", "# İnsan onayı"]) assert.equal(p.split(x).length, 2, x);
});
