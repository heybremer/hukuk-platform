import { readFile } from "node:fs/promises";
import { z } from "zod";
import { pool } from "../src/lib/db";

const kaynaklar = [
  {
    no: "5237",
    tarih: "2004-09-26",
    adet: 345,
    kaynak:
      "https://cdn.tbmm.gov.tr/KKBSPublicFile/D22/Y1/T1/KanunMetni/7221aa18-ab2c-4e93-8281-1185d2711471.html",
  },
  {
    no: "5271",
    tarih: "2004-12-04",
    adet: 335,
    kaynak:
      "https://cdn.tbmm.gov.tr/KKBSPublicFile/D22/Y1/T1/KanunMetni/342d2db4-54b8-4a1e-a94b-213571f2448c.html",
  },
  {
    no: "4857",
    tarih: "2003-05-22",
    adet: 128,
    kaynak:
      "https://cdn.tbmm.gov.tr/KKBSPublicFile/D22/Y1/T1/KanunMetni/359dee72-3cd1-4131-8597-48c58658e326.html",
  },
  {
    no: "5275",
    tarih: "2004-12-13",
    adet: 126,
    kaynak:
      "https://cdn.tbmm.gov.tr/KKBSPublicFile/D22/Y3/T1/KanunMetni/da61c271-a973-4063-891b-93dc4464b9b5.html",
  },
];

const Madde = z.object({
  no: z.string().regex(/^[\w.-]{1,30}$/),
  baslik: z.string(),
  metin: z.string().trim().min(1),
});
const Surum = z.object({
  no: z.string().regex(/^\d{1,6}$/),
  kaynak: z.url({ protocol: /^https$/, hostname: /\.gov\.tr$/ }),
  tarih: z.iso.date(),
  bitis: z.iso.date().optional(),
  kontrol: z.iso.date(),
  maddeler: z.array(Madde).min(1),
});

// Bu dört TBMM belgesi Windows-1254 kodlu Word HTML çıktısıdır.
function ayristir(html: string) {
  const satirlar = Array.from(html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi), (m) =>
    m[1]
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&quot;/g, '"')
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
      .replace(/\s+/g, " ")
      .trim(),
  ).filter(Boolean);
  const maddeler: z.infer<typeof Madde>[] = [];
  for (const satir of satirlar) {
    const es = satir.match(/^(GEÇİCİ )?MADDE\s+(\d+)\b/);
    const onceki = maddeler.at(-1);
    if (es) {
      let baslik = "";
      if (onceki && !es[1]) {
        const bolumler = onceki.metin.split("\n");
        const son = bolumler.at(-1)!;
        if (bolumler.length > 1 && !/[.;:!?]$/.test(son) && son.length < 160) {
          baslik = bolumler.pop()!;
        }
        const kes = bolumler.findIndex((s) => / (KİTAP|KISIM|BÖLÜM)$/.test(s));
        onceki.metin = bolumler.slice(0, kes > 0 ? kes : undefined).join("\n");
      }
      maddeler.push({ no: (es[1] ? "gecici-" : "") + es[2], metin: satir, baslik });
    } else if (onceki) {
      onceki.metin += "\n" + satir;
    }
  }
  return maddeler;
}

async function kaydet(veri: unknown, kabul: boolean) {
  const s = Surum.parse(veri);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const kanun = await db.query("SELECT no FROM kanun WHERE no=$1 FOR UPDATE", [s.no]);
    if (!kanun.rowCount) throw Error("Önce kanunu kataloğa ekleyin.");
    if (!kabul) {
      // Tek madde için kesişen yürürlük aralıklarını engelle.
      const cakisma = await db.query(
        `SELECT no FROM madde WHERE kanun_no=$1 AND NOT kabul
        AND no=ANY($2::text[]) AND tarih<>$3 AND daterange(tarih,bitis) && daterange($3,$4)`,
        [s.no, s.maddeler.map((m) => m.no), s.tarih, s.bitis ?? null],
      );
      if (cakisma.rowCount) throw Error("Çakışan madde sürümü. Önce önceki dönemi kapatın.");
    }
    await db.query(
      `INSERT INTO madde(kanun_no,no,baslik,metin,kaynak,kabul,tarih,bitis,kontrol)
      SELECT $1,no,baslik,metin,$2,$3,$4,$5,$6 FROM jsonb_to_recordset($7) AS x(no text,baslik text,metin text)
      ON CONFLICT (kanun_no,no,kabul,tarih) DO UPDATE SET
        baslik=excluded.baslik, metin=excluded.metin, kaynak=excluded.kaynak,
        bitis=excluded.bitis, kontrol=excluded.kontrol`,
      [s.no, s.kaynak, kabul, s.tarih, s.bitis ?? null, s.kontrol, JSON.stringify(s.maddeler)],
    );
    await db.query("COMMIT");
    console.log(s.no, s.maddeler.length, "madde");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

try {
  const [mod, dizin] = process.argv.slice(2);
  if (mod === "--tbmm") {
    for (const k of kaynaklar) {
      let veri;
      if (dizin) veri = await readFile(dizin + "/met" + k.no);
      else {
        const r = await fetch(k.kaynak, { signal: AbortSignal.timeout(30000) });
        if (!r.ok) throw Error(String(r.status));
        veri = await r.arrayBuffer();
      }
      const html = new TextDecoder("windows-1254").decode(veri);
      const maddeler = ayristir(html);
      if (!html.includes(k.no) || maddeler.length !== k.adet) throw Error(k.no + " kaynak biçimi değişti.");
      await kaydet({ ...k, maddeler, kontrol: new Date().toISOString().slice(0, 10) }, true);
    }
  } else if (mod) {
    await kaydet(JSON.parse(await readFile(mod, "utf8")), false);
  } else throw Error("--tbmm veya denetlenmiş sürüm dosyası gerekir.");
} finally {
  await pool.end();
}
