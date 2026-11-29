import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { metinCikar, DosyaHatasi } from "../src/lib/extract";
import { alanTahmin, anahtarKelimeler, type Karar } from "../src/lib/kb";
import { kimlikleriCoz, type AnalizSonucu } from "../src/lib/analiz";

const klasor = "tests/ornekler/";

for (const uzanti of ["txt", "docx", "pdf"]) {
  test(`${uzanti} dosyasından metin çıkarılır`, async () => {
    const metin = await metinCikar(`dava.${uzanti}`, readFileSync(`${klasor}ornek-is-davasi.${uzanti}`));
    assert.match(metin, /kıdem tazminatı/i);
    assert.match(metin, /Örnek Lojistik/);
  });
}

test("desteklenmeyen biçim reddedilir", async () => {
  await assert.rejects(metinCikar("dava.doc", Buffer.from("x".repeat(100))), DosyaHatasi);
});

test("hukuk alanı tahmini", () => {
  assert.equal(alanTahmin(readFileSync(`${klasor}ornek-is-davasi.txt`, "utf8")), "is");
  assert.equal(alanTahmin("Sanık hakkında TCK 191 uyarınca iddianame düzenlendi, şüpheli tutuklandı."), "ceza");
});

test("anahtar kelimeler durak kelimeleri içermez", () => {
  const k = anahtarKelimeler("dava davacı fazla çalışma fazla çalışma tanık tanık tanık ve ile");
  assert.equal(k[0], "tanık");
  assert.ok(!k.includes("davacı"));
});

test("[K#] kimlikleri yalnızca listedeki kararlara çözülür", () => {
  const kararlar = [{ id: "a" }, { id: "b" }] as Karar[];
  const sonuc = {
    kullanilan_kararlar: ["K1", "K9"],
    riskler: [{ ilgili_kararlar: ["[K2]"] }],
    aciklar: [],
  } as unknown as AnalizSonucu;
  assert.deepEqual(kimlikleriCoz(sonuc, kararlar).sort(), ["a", "b"]);
});
