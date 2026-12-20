/* Elle deneme için: taklit Foundry + köprü. node test/taklit-ortam.mjs [port]  Oda kodu: ITU-2026 */
import { ayarOku, sunucuKur } from "../kopru/server.mjs";
import { sahteFoundry, dinle } from "./sahte-foundry.mjs";
const adres = await dinle(sahteFoundry().s),
  port = Number(process.argv[2] || process.env.PORT || 8788);
(
  await sunucuKur(
    ayarOku({
      FOUNDRY_ADRES: adres,
      FOUNDRY_ANAHTAR: "gizli-anahtar",
      FOUNDRY_MODEL: "test-dagitim",
      ODA_KODU: "ITU-2026",
      BITIS: "2099-01-01T00:00:00Z",
    }),
  )
).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
