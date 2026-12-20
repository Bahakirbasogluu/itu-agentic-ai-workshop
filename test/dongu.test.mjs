/* Döngüyü kur: ekrandaki adımlar, Colab'daki ve kod/dongu.py içindeki kodla aynı kalmalı. */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { ADIMLAR, ARACLAR, donguBol, donguKos, kargoBak } from "../platform/dongu.js";
import { DOSYALAR } from "../kopru/server.mjs";

const PY = await readFile(new URL("../kod/dongu.py", import.meta.url), "utf8");
const cevap = (content) => ({ role: "assistant", content }),
  istek = (siparis_no = "SIP-1187") => ({
    role: "assistant",
    content: null,
    tool_calls: [
      { id: "c1", type: "function", function: { name: "kargo_bak", arguments: JSON.stringify({ siparis_no }) } },
    ],
  });
async function kos(adim, metin, cevaplar, { hafiza = [], onayla = true } = {}) {
  const gelen = [],
    satirlar = [],
    olaylar = [];
  const mesajlar = await donguKos({
    adim,
    metin,
    hafiza,
    enFazla: 3,
    sor: async (m, araclar) => (
      gelen.push({ mesajlar: structuredClone(m), araclar }),
      cevaplar.length > 1 ? cevaplar.shift() : cevaplar[0]
    ),
    onay: async () => onayla,
    satir: async (n) => satirlar.push(n),
    olay: (o) => olaylar.push(o),
  });
  return { gelen, satirlar, olaylar, mesajlar };
}

test("döngü: dosya dört adıma ayrılır, adlar ekranla aynıdır ve 50-60 satırı geçmez", () => {
  const { bas, adimlar } = donguBol(PY);
  assert.deepEqual(
    [...PY.matchAll(/^# ==== ADIM \d: (.+) ====$/gm)].map((m) => m[1]),
    ADIMLAR.map((a) => a.ad),
  );
  assert.equal(adimlar.length, 4);
  assert.match(bas, /def gonder/);
  const satir = adimlar
    .join("\n")
    .split("\n")
    .filter((s) => s.trim() && !s.trim().startsWith("#"));
  assert.ok(satir.length <= 60, String(satir.length));
  assert.ok(DOSYALAR.has("kod/dongu.py") && DOSYALAR.has("platform/dongu.js"));
});

test("döngü: araç tanımı ve sonucu Python'dakiyle aynı", () => {
  const r = JSON.parse(
    execFileSync(
      "python3",
      [
        "-c",
        `import ast, json, sys
a = ast.parse(sys.stdin.read())
sec = [x for x in a.body if getattr(x, "name", "") == "kargo_bak" or (isinstance(x, ast.Assign) and getattr(x.targets[0], "id", "") == "ARACLAR")]
n = {}
exec(compile(ast.Module(sec, []), "x", "exec"), n)
print(json.dumps([n["ARACLAR"], n["kargo_bak"]("SIP-1")]))`,
      ],
      { input: PY, encoding: "utf8" },
    ),
  );
  assert.deepEqual(r, [ARACLAR, kargoBak("SIP-1")]);
});

test("döngü: 1. adım hatırlamaz, 2. adım listenin tamamını gönderir", async () => {
  const bir = await kos(1, "Adım ne?", [cevap("Bilmiyorum.")], { hafiza: [{ role: "user", content: "Adım Deniz." }] });
  assert.deepEqual(bir.gelen[0].mesajlar, [{ role: "user", content: "Adım ne?" }]);
  const hafiza = [];
  await kos(2, "Adım Deniz.", [cevap("Merhaba.")], { hafiza });
  const iki = await kos(2, "Adım ne?", [cevap("Deniz.")], { hafiza });
  assert.deepEqual(
    iki.gelen[0].mesajlar.map((m) => m.content),
    ["Adım Deniz.", "Merhaba.", "Adım ne?"],
  );
  assert.equal(hafiza.length, 4);
});

test("döngü: 3. adımda araç istenir ama çalışmaz", async () => {
  const { gelen, olaylar } = await kos(3, "SIP-1187 nerede?", [istek()]);
  assert.equal(gelen.length, 1);
  assert.deepEqual(gelen[0].araclar, ARACLAR);
  assert.deepEqual(
    olaylar.map((o) => o.t),
    ["gitti", "istek"],
  );
});

test("döngü: 4. adım onaydan sonra çalıştırır, ret ve adım sınırında durur", async () => {
  const evet = await kos(4, "SIP-1187 nerede?", [istek(), cevap("Bursa'da.")]);
  assert.deepEqual(evet.satirlar, [1, 2, 3, 4, 1, 2, 5]);
  assert.deepEqual(evet.gelen[1].mesajlar.at(-1), {
    role: "tool",
    tool_call_id: "c1",
    content: kargoBak("SIP-1187"),
  });
  assert.equal(evet.olaylar.at(-1).metin, "Bursa'da.");
  const hayir = await kos(4, "SIP-1187 nerede?", [istek(), cevap("Bakamadım.")], { onayla: false });
  assert.equal(hayir.gelen[1].mesajlar.at(-1).content, "Kullanıcı onay vermedi.");
  const sinir = await kos(4, "x", [istek()]);
  assert.equal(sinir.gelen.length, 3);
  assert.match(sinir.olaylar.at(-1).metin, /sınır/);
  for (const n of [1, 2, 3, 4, 5]) assert.match(donguBol(PY).adimlar[3], new RegExp(`# ${n}\\.`));
});
