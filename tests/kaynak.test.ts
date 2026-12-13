import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { kaynaklariDogrula, maskele } from "../src/lib/kaynak";
import { KararGirdi } from "../src/lib/karar-sema";
import { metinCikar } from "../src/lib/extract";

test("kaynak dışı ve değiştirilmiş alıntılar engellenir", () => {
  const b = [{ ad: "Belge", url: "/dosyalar", metin: "Taraflar görüşme için hazır bulundu." }];
  const a = { sira: 1, alinti: "görüşme için hazır bulundu" };
  assert.equal(kaynaklariDogrula(b, [a])[0].url, b[0].url);
  assert.throws(() => kaynaklariDogrula(b, []));
  assert.throws(() => kaynaklariDogrula(b, [{ ...a, sira: 2 }]));
  assert.throws(() => kaynaklariDogrula(b, [{ ...a, alinti: "görüşme için hazır bulunmadı" }]));
});

test("kaynak URL’si olmayan ve kurgusal kararlar doğrulanamaz", () => {
  const k = {
    kaynak: "ornek",
    kaynak_id: "1",
    mahkeme: "Örnek",
    alan: "ceza",
    konu: "test",
    ozet: "örnek",
    tam_metin: "test",
    dogrulandi: true,
  };
  assert.equal(KararGirdi.safeParse(k).success, false);
  assert.equal(KararGirdi.safeParse({ ...k, kaynak_url: "https://example.org", ornek_veri: true }).success, false);
});

test("Claude girdisinde iletişim ve kimlik bilgileri maskelenir", () => {
  const sonuc = maskele("Kimlik 12345678901, eposta kisi@example.org, telefon +90 555 111 22 33");
  assert.doesNotMatch(sonuc, /123456|example|555/);
});

test("UDF arşivinden sadece belge metni okunur", async () => {
  const zip = new JSZip();
  const belge = "Müvekkil, mahkemeye sunduğu dilekçenin incelenmesini talep etmiştir.";
  zip.file(
    "content.xml",
    "<template><content><![CDATA[" + belge + "]]></content><properties>gizli</properties></template>",
  );
  assert.equal(await metinCikar("belge.udf", await zip.generateAsync({ type: "nodebuffer" })), belge);
});
