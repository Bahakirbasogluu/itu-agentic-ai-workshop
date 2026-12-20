/* MCP sunucusu (Streamable HTTP, durumsuz). İki dönemi de konuşur:
   - 2026-07-28: her istek sürümünü kendi taşır, el sıkışma yoktur
   - 2025-11-25 ve öncesi: istemci initialize ile başlar
   Belge: https://modelcontextprotocol.io/specification/2026-07-28 */
import { ARACLAR } from "./komutlar.mjs";

const YENI = "2026-07-28",
  ESKI = ["2025-11-25", "2025-06-18", "2025-03-26"],
  ON = "io.modelcontextprotocol/";
const KIMLIK = { name: "agent-studyosu", title: "Agent Stüdyosu", version: "2.0.0" };
const KULLANIM =
  "Bu sunucu, anahtarın sahibinin Agent Stüdyosu alanını yönetir: tema, menü, sayfalar, paneller, agent'lar ve akışlar. Önce platformu_oku ile kimlikleri öğren.";
const liste = ARACLAR.map((a) => ({
  name: a.ad,
  title: a.baslik,
  description: a.aciklama,
  inputSchema: a.sema,
  annotations: { readOnlyHint: !!a.okur, destructiveHint: !!a.siler, openWorldHint: false },
}));
const coz = (v) => {
  const m = /^=\?base64\?(.*)\?=$/.exec(v || "");
  return m ? Buffer.from(m[1], "base64").toString("utf8") : v;
};

/* calistir(ad, arg) komutu kişinin alanında çalıştırır ve { hata, sonuc } döndürür. */
export function mcpIstegi(basliklar, j, calistir) {
  const hata = (durum, code, message, data) => ({
    durum,
    govde: { jsonrpc: "2.0", id: j?.id ?? null, error: { code, message, ...(data ? { data } : {}) } },
  });
  if (!j || Array.isArray(j) || j.jsonrpc !== "2.0" || typeof j.method !== "string")
    return hata(400, -32600, "Geçersiz JSON-RPC isteği");
  if (j.id === undefined) return { durum: 202 }; // bildirimler cevapsızdır
  const p = j.params || {},
    surum = p._meta?.[ON + "protocolVersion"],
    yeni = surum !== undefined;
  const tamam = (result) => ({
    durum: 200,
    govde: {
      jsonrpc: "2.0",
      id: j.id,
      result: yeni ? { resultType: "complete", ...result, _meta: { [ON + "serverInfo"]: KIMLIK } } : result,
    },
  });

  if (yeni) {
    const b = basliklar["mcp-protocol-version"];
    if (b !== surum) return hata(400, -32020, "Header mismatch: MCP-Protocol-Version");
    if (surum !== YENI)
      return hata(400, -32022, "Unsupported protocol version", { supported: [YENI, ...ESKI], requested: surum });
    if (basliklar["mcp-method"] !== j.method) return hata(400, -32020, "Header mismatch: Mcp-Method");
    if (j.method === "tools/call" && coz(basliklar["mcp-name"]) !== p.name)
      return hata(400, -32020, "Header mismatch: Mcp-Name");
  }
  switch (j.method) {
    case "server/discover":
      return tamam({
        supportedVersions: [YENI, ...ESKI],
        capabilities: { tools: {} },
        instructions: KULLANIM,
        ttlMs: 3_600_000,
        cacheScope: "public",
      });
    case "initialize":
      return tamam({
        protocolVersion: ESKI.includes(p.protocolVersion) ? p.protocolVersion : ESKI[0],
        capabilities: { tools: {} },
        serverInfo: KIMLIK,
        instructions: KULLANIM,
      });
    case "ping":
      return tamam({});
    case "tools/list":
      return tamam({ tools: liste, ...(yeni ? { ttlMs: 300_000, cacheScope: "public" } : {}) });
    case "tools/call": {
      if (!liste.some((a) => a.name === p.name))
        return hata(200, -32602, "Bilinmeyen araç: " + String(p.name).slice(0, 60));
      const r = calistir(p.name, p.arguments || {});
      return tamam({
        content: [
          {
            type: "text",
            text: JSON.stringify(
              r.hata ? { hata: r.hata } : r.ozet ? { ...r.sonuc, ozet: r.ozet, hedef: r.hedef } : r.sonuc,
            ),
          },
        ],
        isError: !!r.hata,
      });
    }
    default:
      return hata(yeni ? 404 : 200, -32601, "Method not found");
  }
}
