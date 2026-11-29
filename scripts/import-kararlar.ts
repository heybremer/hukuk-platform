/**
 * Karar içe aktarma aracı.
 * Kullanım: npm run kararlar:import -- <dosya.json | dosya.jsonl>
 * Dosya, src/lib/karar-sema.ts içindeki KararGirdi biçiminde kayıtlar içermelidir.
 * Gerçek bir kaynağa (ör. Yargıtay, UYAP emsal veya lisanslı veri sağlayıcı) bağlanırken
 * o kaynağın çıktısını bu biçime dönüştüren küçük bir adaptör yazmak yeterlidir.
 */
import { readFileSync } from "node:fs";
import { KararGirdi } from "../src/lib/karar-sema";
import { kararKaydet } from "../src/lib/kb";
import { pool } from "../src/lib/db";

const dosya = process.argv[2];
if (!dosya) {
  console.error("Kullanım: npm run kararlar:import -- <dosya.json|dosya.jsonl>");
  process.exit(1);
}

const ham = readFileSync(dosya, "utf8");
const kayitlar: unknown[] = dosya.endsWith(".jsonl")
  ? ham.split("\n").filter((s) => s.trim()).map((s) => JSON.parse(s))
  : JSON.parse(ham);

let eklendi = 0, guncellendi = 0, hatali = 0;
for (const [i, k] of kayitlar.entries()) {
  const r = KararGirdi.safeParse(k);
  if (!r.success) {
    hatali++;
    console.error(`Kayıt ${i + 1} atlandı: ${r.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
    continue;
  }
  (await kararKaydet(r.data)) === "eklendi" ? eklendi++ : guncellendi++;
}
await pool.end();
console.log(`İçe aktarma bitti: ${eklendi} eklendi, ${guncellendi} güncellendi, ${hatali} hatalı.`);
