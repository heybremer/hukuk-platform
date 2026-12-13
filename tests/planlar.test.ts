import { test } from "node:test";
import assert from "node:assert/strict";
import { paketler, planBilgisi, planGecerli, planKodu } from "../src/lib/odeme/planlar";

test("Yıllık paketler on aylık ücretle on iki aylık hak verir", () => {
  for (const paket of paketler) {
    const aylik = planKodu(paket, "aylik");
    const yillik = planKodu(paket, "yillik");
    assert.ok(planGecerli(aylik) && planGecerli(yillik));
    const ay = planBilgisi(aylik);
    const yil = planBilgisi(yillik);
    assert.ok(ay.hak && ay.hak > 0);
    assert.equal(yil.hak, ay.hak * 12);
    assert.equal(yil.fiyat, ay.fiyat * 10);
    assert.equal(yil.donemAy, 12);
  }
});

test("Önceki abonelikler sınırsız kalır, yeni satışta seçilemez", () => {
  assert.equal(planBilgisi("aylik").hak, null);
  assert.equal(planBilgisi("yillik").hak, null);
  for (const kod of ["aylik", "yillik", null, "buro", "buro_aylik_", "constructor"]) {
    assert.equal(planGecerli(kod), false);
  }
});
