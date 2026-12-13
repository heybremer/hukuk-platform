export type Belge = { ad: string; url: string; metin: string };
export type Atif = { sira: number; alinti: string };
export type Kaynak = Omit<Belge, "metin"> & { alinti: string };

export function maskele(s: string) {
  return s
    .replace(/\bTR(?:\s*\d){24}\b/gi, "[IBAN]")
    .replace(/\b\d{11}\b/g, "[Kimlik veya telefon]")
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[E-posta]")
    .replace(/(?:\+90|0)?[\s(-]*5\d{2}\)?[ -]*\d{3}[ -]*\d{2}[ -]*\d{2}\b/g, " [Telefon]");
}

export function kaynaklariDogrula(belgeler: Belge[], atiflar: Atif[]): Kaynak[] {
  if (!atiflar.length) throw Error("Kaynak bulunamadı.");
  return atiflar.map(({ sira, alinti }) => {
    const belge = belgeler[sira - 1];
    const metin = alinti.trim();
    if (!Number.isInteger(sira) || !belge || metin.length < 15 || !belge.metin.includes(metin))
      throw Error("Alıntı doğrulanamadı.");
    return { ad: belge.ad, url: belge.url, alinti: metin };
  });
}
