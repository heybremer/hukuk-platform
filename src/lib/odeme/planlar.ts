// VARSAYIM: Fiyatlar yer tutucudur; gerçek fiyatlar belirlenince burada ve
// Tutarlar KDV dahil TL olarak kabul edilmiştir.
export const PLANLAR = {
  aylik: { ad: "Aylık", fiyat: 1490, donemAy: 1, aciklama: "Aylık havale ile ödenir, otomatik yenilenmez." },
  yillik: { ad: "Yıllık", fiyat: 14900, donemAy: 12, aciklama: "Tek havale ile bir yıl, iki ay ücretsiz." },
} as const;
export type PlanKodu = keyof typeof PLANLAR;

export function planGecerli(p: unknown): p is PlanKodu {
  return p === "aylik" || p === "yillik";
}

export function tl(n: number) {
  return n.toLocaleString("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
}
