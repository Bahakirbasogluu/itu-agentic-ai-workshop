/* Testler için taklit Foundry. Gerçek servisin reddedeceği konuşma biçimlerini o da reddeder. */
import http from "node:http";

const SENARYO = {
  musteri_bul: () => ["mesafe_bul", { nereden: "Bursa", nereye: "Ankara" }],
  mesafe_bul: (s) => ["fiyat_hesapla", { km: s.km, palet: 10, sogutmali: false, indirim_orani: 0 }],
  fiyat_hesapla: (s) => [
    "siparis_ac",
    {
      eposta: "depo@egetekstil.example",
      nereden: "Bursa",
      nereye: "Ankara",
      palet: 10,
      tarih: "28.12.2026",
      sogutmali: false,
      tutar_tl: s.tutar_tl,
    },
  ],
};
/* "Döngüyü kur" ekranının mesajları: yalnızca gelen listeye bakar, hatırlamaz. */
function dongudenCevap(mesajlar) {
  const son = mesajlar.at(-1);
  if (son.role === "tool" && /^SIP-\d+: |^Kullanıcı onay vermedi/.test(son.content)) return son.content;
  if (son.content === "Adım ne?") {
    const ad = mesajlar.map((m) => /^Adım (\p{L}+)\.$/u.exec(m.content)?.[1]).find(Boolean);
    return ad ? `Adın ${ad}.` : "Adını bilmiyorum, henüz söylemedin.";
  }
  return /^Adım (\p{L}+)\.$/u.test(son.content) ? "Merhaba, tanıştığıma memnun oldum." : null;
}
function denetle(g) {
  if (g.model !== "test-dagitim") return "model yanlış";
  if (!Number.isInteger(g.max_completion_tokens)) return "cevap sınırı yok";
  let bekleyen = [];
  for (const m of g.messages) {
    if (!["system", "user", "assistant", "tool"].includes(m.role)) return "rol yanlış";
    if (m.role === "tool") {
      if (!bekleyen.includes(m.tool_call_id)) return "eşleşmeyen tool_call_id";
      bekleyen = bekleyen.filter((x) => x !== m.tool_call_id);
      if (typeof m.content !== "string") return "tool içeriği metin değil";
      continue;
    }
    if (bekleyen.length) return "cevapsız araç çağrısı";
    if (m.role === "assistant") bekleyen = (m.tool_calls || []).map((c) => c.id);
  }
  if (bekleyen.length) return "cevapsız araç çağrısı";
  for (const t of g.tools || [])
    if (t.type !== "function" || t.function.parameters?.type !== "object") return "araç tanımı geçersiz";
}
export function sahteFoundry({ yogunHer = 0 } = {}) {
  let n = 0;
  const gelen = [];
  const s = http.createServer(async (req, res) => {
    const p = [];
    for await (const x of req) p.push(x);
    const g = JSON.parse(Buffer.concat(p));
    n++;
    gelen.push({ baslik: req.headers, govde: g });
    const yaz = (d, o, h = {}) => {
      res.writeHead(d, { "content-type": "application/json", ...h });
      res.end(JSON.stringify(o));
    };
    if (req.url !== "/openai/v1/chat/completions" || req.headers["api-key"] !== "gizli-anahtar")
      return yaz(401, { error: { message: "anahtar" } });
    if (yogunHer && n % yogunHer === 0) return yaz(429, { error: { message: "rate" } }, { "retry-after": "1" });
    if (JSON.stringify(g.messages).includes("FILTRE-DENE"))
      return yaz(400, { error: { code: "content_filter", message: "filtered" } });
    const kusur = denetle(g);
    if (kusur) return yaz(400, { error: { message: kusur } });
    const son = g.messages.at(-1),
      araclar = (g.tools || []).map((t) => t.function.name);
    let cagri;
    if (son.role === "tool") {
      const once = g.messages.findLast((m) => m.role === "assistant").tool_calls.at(-1).function.name;
      const f = SENARYO[once];
      if (f) cagri = f(JSON.parse(son.content));
    } else if (araclar.includes("musteri_bul")) cagri = ["musteri_bul", { eposta: "depo@egetekstil.example" }];
    // Ekip lideri: önce iki üyeye aynı anda, sonra cevap
    if (araclar.includes("agent_sor") && son.role === "user") {
      const ad = g.tools.find((t) => t.function.name === "agent_sor").function.parameters.properties.agent.enum;
      return yaz(200, {
        choices: [
          {
            message: {
              role: "assistant",
              content: "Görevleri dağıtıyorum.",
              tool_calls: ad.slice(0, 2).map((x, i) => ({
                id: "d" + n + i,
                type: "function",
                function: { name: "agent_sor", arguments: JSON.stringify({ agent: x, gorev: "bak" }) },
              })),
            },
          },
        ],
        usage: { total_tokens: 10 },
      });
    }
    if (araclar.length === 1 && araclar[0] === "kargo_bak" && son.role === "user")
      cagri = ["kargo_bak", { siparis_no: "SIP-1187" }];
    if (cagri && !araclar.includes(cagri[0])) cagri = null;
    yaz(200, {
      choices: [
        {
          message: cagri
            ? {
                role: "assistant",
                content: null,
                refusal: null,
                tool_calls: [
                  { id: "c" + n, type: "function", function: { name: cagri[0], arguments: JSON.stringify(cagri[1]) } },
                ],
              }
            : {
                role: "assistant",
                content: g.messages[0].content?.includes("EVET ya da HAYIR")
                  ? son.content.includes("kötü")
                    ? "HAYIR"
                    : "EVET"
                  : dongudenCevap(g.messages) || "hazır",
                refusal: null,
              },
        },
      ],
      usage: { total_tokens: Math.ceil(JSON.stringify(g).length / 3) },
    });
  });
  return { s, gelen, sayi: () => n };
}
export const dinle = (s) =>
  new Promise((r) => s.listen(0, "127.0.0.1", () => r("http://127.0.0.1:" + s.address().port)));
