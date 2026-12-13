/**
 * Karar içe aktarma aracı.
 * Kullanım: npm run kararlar:import -- <dosya.json | dosya.jsonl>
 * Dosya, src/lib/karar-sema.ts içindeki KararGirdi biçiminde kayıtlar içermelidir.
 * Gerçek bir kaynağa (ör. Yargıtay, UYAP emsal veya lisanslı veri sağlayıcı) bağlanırken
 * o kaynağın çıktısını bu biçime dönüştüren küçük bir adaptör yazmak yeterlidir.
 */
import { createInterface } from "node:readline";
import { createReadStream, readFileSync } from "node:fs";
import { KararGirdi } from "../src/lib/karar-sema";
import { kararKaydet } from "../src/lib/kb";
import { pool } from "../src/lib/db";

const dosya = process.argv[2];
if (!dosya) {
  console.error("Kullanım: npm run kararlar:import -- <dosya.json|dosya.jsonl>");
  process.exit(1);
}

const satirli = dosya.endsWith(".jsonl");
const kayitlar = satirli
  ? createInterface({input:createReadStream(dosya),crlfDelay:Infinity})
  : JSON.parse(readFileSync(dosya, "utf8"));
let eklendi = 0, guncellendi = 0, hatali = 0, i = 0;
for await (const satir of kayitlar) {
  i++;
  if (satirli && !satir.trim()) continue;
  let k;
  try {
    k = satirli ? JSON.parse(satir) : satir;
  } catch {
    console.error("Geçersiz JSON satırı", i);
    hatali++;
    continue;
  }
  const r = KararGirdi.safeParse(k);
  if (!r.success) {
    hatali++;
    console.error(`Kayıt ${i} atlandı: ${r.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
    continue;
  }
  (await kararKaydet(r.data)) === "eklendi" ? eklendi++ : guncellendi++;
}
await pool.end();
console.log(`İçe aktarma bitti: ${eklendi} eklendi, ${guncellendi} güncellendi, ${hatali} hatalı.`);

if (hatali) process.exitCode=1;
