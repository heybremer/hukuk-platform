export const PAKETLER = {
  bireysel: { ad: "Bireysel", fiyat: 990, hak: 20, hedef: "Ayda birkaç dosya üzerinde çalışan avukatlar için." },
  profesyonel: {
    ad: "Profesyonel",
    fiyat: 1990,
    hak: 50,
    hedef: "Her hafta dosya inceleyen avukatlar ve küçük ekipler için.",
  },
  buro: { ad: "Büro", fiyat: 3990, hak: 120, hedef: "Yoğun dava ve araştırma trafiği olan hukuk büroları için." },
} as const;

export type Paket = keyof typeof PAKETLER;
export const paketler = Object.keys(PAKETLER) as Paket[];
export type Donem = "aylik" | "yillik";
export type YeniPlan = `${Paket}_${Donem}`;
export type PlanKodu = YeniPlan | Donem;

export function planKodu(paket: Paket, donem: Donem): YeniPlan {
  return `${paket}_${donem}`;
}

export function planBilgisi(kod: PlanKodu) {
  const yillik = kod.endsWith("yillik");
  const donemAy = yillik ? 12 : 1;
  const sure = yillik ? "Yıllık" : "Aylık";
  // Daha önce satılan sınırsız aboneliklerin ve bekleyen taleplerin koşulları.
  if (kod === "aylik" || kod === "yillik") return { ad: sure, donemAy, hak: null, fiyat: yillik ? 14900 : 1490 };
  const paket = PAKETLER[kod.split("_")[0] as Paket];
  return {
    ad: paket.ad + " · " + sure,
    donemAy,
    hak: paket.hak * donemAy,
    fiyat: paket.fiyat * (yillik ? 10 : 1),
  };
}

export function planGecerli(p: unknown): p is YeniPlan {
  return paketler.some((k) => p === planKodu(k, "aylik") || p === planKodu(k, "yillik"));
}

export function tl(n: number) {
  return n.toLocaleString("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
}

export function denemeLimiti() {
  const hak = Number(process.env.TRIAL_ANALYSES ?? 3);
  return Number.isSafeInteger(hak) && hak >= 0 ? hak : 3;
}
