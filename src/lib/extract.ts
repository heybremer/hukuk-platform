import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

export const DESTEKLENEN = [".pdf", ".docx", ".txt"] as const;
export const MAKS_BOYUT = 20 * 1024 * 1024; // 20 MB

export class DosyaHatasi extends Error {}

/** Yüklenen dava dosyasından düz metin çıkarır (PDF, Word .docx veya .txt). */
export async function metinCikar(dosyaAdi: string, veri: Buffer): Promise<string> {
  const ad = dosyaAdi.toLowerCase();
  if (veri.length > MAKS_BOYUT) throw new DosyaHatasi("Dosya 20 MB sınırını aşıyor.");

  let metin: string;
  if (ad.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(veri));
    const { text } = await extractText(pdf, { mergePages: true });
    metin = Array.isArray(text) ? text.join("\n") : text;
  } else if (ad.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer: veri });
    metin = value;
  } else if (ad.endsWith(".txt")) {
    metin = veri.toString("utf8");
  } else if (ad.endsWith(".doc")) {
    throw new DosyaHatasi("Eski .doc biçimi desteklenmiyor. Lütfen Word'de .docx veya PDF olarak kaydedip yükleyin.");
  } else {
    throw new DosyaHatasi("Desteklenen biçimler: PDF, Word (.docx), metin (.txt).");
  }

  metin = metin.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (metin.length < 50) {
    throw new DosyaHatasi(
      "Dosyadan okunabilir metin çıkarılamadı. Taranmış (resim) bir PDF olabilir; metin içeren bir PDF veya Word dosyası yükleyin.",
    );
  }
  return metin;
}
