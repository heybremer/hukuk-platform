import { query } from "./db";
import type { KararGirdi } from "./karar-sema";

export type Karar = {
  id: string;
  kaynak: string;
  mahkeme: string;
  esas_no: string | null;
  karar_no: string | null;
  karar_tarihi: string | null;
  alan: "is" | "ceza";
  konu: string;
  ozet: string;
  tam_metin: string;
  ilgili_mevzuat: string[];
  sonuc: string | null;
  ornek_veri: boolean;
  skor?: number;
};

const ALAN_ISARETLERI: Record<"is" | "ceza", string[]> = {
  is: ["işçi", "işveren", "kıdem", "ihbar", "tazminat", "fesih", "mesai", "işe iade", "sgk", "iş kanunu", "4857", "ücret", "yıllık izin", "arabulucu", "iş akdi", "iş sözleşmesi"],
  ceza: ["sanık", "şüpheli", "savcılık", "iddianame", "tck", "5237", "cmk", "5271", "suç", "hapis", "kovuşturma", "soruşturma", "müşteki", "mağdur", "beraat", "mahkumiyet", "tutuklama", "hagb"],
};

/** Metnin iş hukuku mu ceza hukuku mu olduğunu basit işaretlerle tahmin eder. */
export function alanTahmin(metin: string): "is" | "ceza" | null {
  const m = metin.toLocaleLowerCase("tr");
  const say = (k: string[]) => k.reduce((t, w) => t + (m.split(w).length - 1), 0);
  const is = say(ALAN_ISARETLERI.is);
  const ceza = say(ALAN_ISARETLERI.ceza);
  if (is === 0 && ceza === 0) return null;
  if (is > ceza * 1.5) return "is";
  if (ceza > is * 1.5) return "ceza";
  return null;
}

const DURAK = new Set(
  "ve veya ile için bir bu şu o da de ki mi mı mu mü ne gibi daha çok en her ancak ama fakat olan olarak olup olduğu olduğunu olması ise kadar sonra önce göre karşı üzerine dair ilgili tarafından yapılan edilen edildiği tarihli tarihinde sayılı madde maddesi nolu no dosya dava davacı davalı mahkeme mahkemesi karar kararı yazı sayın tarih günü hakkında".split(" "),
);

/** Dava metninden arama için anahtar kelimeleri çıkarır. */
export function anahtarKelimeler(metin: string, adet = 30): string[] {
  const sayac = new Map<string, number>();
  for (const k of metin.toLocaleLowerCase("tr").match(/[a-zçğıöşüâîû]{4,}/g) ?? []) {
    if (DURAK.has(k)) continue;
    sayac.set(k, (sayac.get(k) ?? 0) + 1);
  }
  return [...sayac.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, adet)
    .map(([k]) => k);
}

const ALANLAR = `id, kaynak, mahkeme, esas_no, karar_no, to_char(karar_tarihi, 'YYYY-MM-DD') AS karar_tarihi,
  alan, konu, ozet, tam_metin, ilgili_mevzuat, sonuc, ornek_veri`;

/** Dava metnine en çok benzeyen kararları tam metin aramasıyla bulur. */
export async function ilgiliKararlar(metin: string, alan: "is" | "ceza" | null, limit = 8): Promise<Karar[]> {
  const kelimeler = anahtarKelimeler(metin);
  if (kelimeler.length === 0) return [];
  const tsq = kelimeler.join(" | ");
  return query<Karar>(
    `SELECT ${ALANLAR}, ts_rank_cd(arama, q) AS skor
       FROM karar, to_tsquery('turkish', $1) q
      WHERE arama @@ q AND ($2::text IS NULL OR alan = $2)
      ORDER BY skor DESC
      LIMIT $3`,
    [tsq, alan, limit],
  );
}

/** Avukatın serbest metinle karar araması. */
export async function kararAra(q: string, alan: "is" | "ceza" | null, limit = 20): Promise<Karar[]> {
  if (!q.trim()) {
    return query<Karar>(
      `SELECT ${ALANLAR} FROM karar WHERE ($1::text IS NULL OR alan = $1) ORDER BY karar_tarihi DESC NULLS LAST LIMIT $2`,
      [alan, limit],
    );
  }
  return query<Karar>(
    `SELECT ${ALANLAR}, ts_rank_cd(arama, q) AS skor
       FROM karar, websearch_to_tsquery('turkish', $1) q
      WHERE arama @@ q AND ($2::text IS NULL OR alan = $2)
      ORDER BY skor DESC
      LIMIT $3`,
    [q, alan, limit],
  );
}

export async function kararlarById(ids: string[]): Promise<Karar[]> {
  if (ids.length === 0) return [];
  return query<Karar>(`SELECT ${ALANLAR} FROM karar WHERE id = ANY($1::uuid[])`, [ids]);
}

/** Kararı ekler; aynı kaynak + kaynak_id varsa günceller. */
export async function kararKaydet(k: KararGirdi): Promise<"eklendi" | "guncellendi"> {
  const rows = await query<{ eklendi: boolean }>(
    `INSERT INTO karar (kaynak, kaynak_id, mahkeme, esas_no, karar_no, karar_tarihi, alan, konu, ozet, tam_metin,
                        anahtar_kelimeler, ilgili_mevzuat, sonuc, ornek_veri)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (kaynak, kaynak_id) DO UPDATE SET
       mahkeme = EXCLUDED.mahkeme, esas_no = EXCLUDED.esas_no, karar_no = EXCLUDED.karar_no,
       karar_tarihi = EXCLUDED.karar_tarihi, alan = EXCLUDED.alan, konu = EXCLUDED.konu, ozet = EXCLUDED.ozet,
       tam_metin = EXCLUDED.tam_metin, anahtar_kelimeler = EXCLUDED.anahtar_kelimeler,
       ilgili_mevzuat = EXCLUDED.ilgili_mevzuat, sonuc = EXCLUDED.sonuc, ornek_veri = EXCLUDED.ornek_veri,
       ice_aktarma = now()
     RETURNING (xmax = 0) AS eklendi`,
    [k.kaynak, k.kaynak_id, k.mahkeme, k.esas_no ?? null, k.karar_no ?? null, k.karar_tarihi ?? null, k.alan,
     k.konu, k.ozet, k.tam_metin, k.anahtar_kelimeler, k.ilgili_mevzuat, k.sonuc ?? null, k.ornek_veri],
  );
  return rows[0]?.eklendi ? "eklendi" : "guncellendi";
}
