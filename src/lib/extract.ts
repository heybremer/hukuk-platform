import mammoth from "mammoth";
import { extractText, getDocumentProxy, renderPageAsImage } from "unpdf";
import { pipeline } from "node:stream/promises";
import { Writable } from "node:stream";
import JSZip from "jszip";
import { DOMParser } from "@xmldom/xmldom";
import { join } from "node:path";
import { createWorker } from "tesseract.js";

export const DESTEKLENEN = [".pdf", ".docx", ".txt", ".udf", ".png", ".jpg", ".jpeg"] as const;
export const MAKS_BOYUT = 20 * 1024 * 1024;
export class DosyaHatasi extends Error {}

async function udf(veri: Buffer) {
  const arsiv = await JSZip.loadAsync(veri);
  const icerik = arsiv.file("content.xml");
  if (!icerik) throw new DosyaHatasi("UDF içinde content.xml bulunamadı.");
  const parcalar: Buffer[] = [];
  let boyut = 0;
  await pipeline(
    icerik.nodeStream(),
    new Writable({
      write(parca, _encoding, done) {
        boyut += parca.length;
        if (boyut > MAKS_BOYUT) return done(new DosyaHatasi("UDF metni çok büyük."));
        parcalar.push(parca);
        done();
      },
    }),
  );
  const xml = Buffer.concat(parcalar).toString("utf8");
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new DosyaHatasi("UDF yapısı desteklenmiyor.");
  const belge = new DOMParser().parseFromString(xml, "application/xml");
  return belge.getElementsByTagName("content").item(0)?.textContent ?? "";
}

async function ocrIslem(islem: (oku: (veri: Buffer) => Promise<string>) => Promise<string>) {
  const worker = await createWorker("tur", 1, {
    langPath: join(process.cwd(), "node_modules", "@tesseract.js-data", "tur", "4.0.0_best_int"),
    cacheMethod: "none",
    errorHandler: () => {},
  });
  try {
    return await islem(async (veri) => (await worker.recognize(veri)).data.text);
  } finally {
    await worker.terminate();
  }
}

async function pdfOku(veri: Buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(veri));
  try {
    const { text } = await extractText(pdf, { mergePages: false });
    const sayfalar = Array.isArray(text) ? text : [text];
    const tarama = sayfalar.flatMap((s, i) => (s.trim().length < 15 ? [i] : []));
    if (tarama.length > 10)
      throw new DosyaHatasi("OCR için belgeyi en fazla 10 taranmış sayfalık parçalara bölün.");
    if (tarama.length) {
      await ocrIslem(async (oku) => {
        for (const i of tarama) {
          const sayfa = await pdf.getPage(i + 1);
          const { width, height } = sayfa.getViewport({ scale: 1 });
          const resim = await renderPageAsImage(pdf, i + 1, {
            scale: 2000 / Math.max(width, height),
            canvasImport: () => import("@napi-rs/canvas"),
          });
          const okunan = await oku(Buffer.from(resim));
          if (okunan.trim()) sayfalar[i] = okunan;
        }
        return "";
      });
    }
    if (sayfalar.join("").trim().length < 50) return "";
    return sayfalar
      .map((s, i) => "[Sayfa " + (i + 1) + (tarama.includes(i) ? " · OCR" : "") + "]\n" + s)
      .join("\n\n");
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function metinCikar(dosyaAdi: string, veri: Buffer): Promise<string> {
  const ad = dosyaAdi.toLowerCase();
  if (veri.length > MAKS_BOYUT) throw new DosyaHatasi("Dosya 20 MB sınırını aşıyor.");
  let metin: string;
  if (ad.endsWith(".pdf")) metin = await pdfOku(veri);
  else if (ad.endsWith(".docx")) metin = (await mammoth.extractRawText({ buffer: veri })).value;
  else if (ad.endsWith(".txt")) metin = veri.toString("utf8");
  else if (ad.endsWith(".udf")) metin = await udf(veri);
  else if (/\.(png|jpe?g)$/.test(ad)) {
    if (!veri.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) && veri.readUInt16BE(0) !== 0xffd8)
      throw new DosyaHatasi("Geçerli bir PNG veya JPEG seçin.");
    metin = await ocrIslem((oku) => oku(veri));
  } else throw new DosyaHatasi("Desteklenen biçimler: PDF, DOCX, TXT, UDF, PNG ve JPEG.");
  metin = metin
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (metin.length < 50) throw new DosyaHatasi("En az 50 karakter okunabilen bir belge seçin.");
  return metin;
}
