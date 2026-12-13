import { query } from "./db";

export type Kanun = { no: string; ad: string; kisaltma: string; kaynak: string; adet: number };
export type Madde = {
  id: string;
  kanun_no: string;
  no: string;
  ad: string;
  baslik: string;
  metin: string;
  kaynak: string;
  kabul: boolean;
  tarih: string;
  bitis: string | null;
  kontrol: string;
};
export const alanlar = `m.id,m.kanun_no,m.no,k.ad,m.baslik,m.metin,m.kaynak,m.kabul,
  m.tarih::text,m.bitis::text,m.kontrol::text`;

export function katalog(q: string) {
  return query<Kanun>(
    `SELECT k.*,(SELECT count(DISTINCT m.no)::int FROM madde m WHERE m.kanun_no=k.no) adet
    FROM kanun k WHERE no LIKE $1||'%' OR ad ILIKE '%'||$1||'%' OR kisaltma ILIKE '%'||$1||'%'
    ORDER BY adet DESC,ad`,
    [q],
  );
}

export function maddeAra(q: string, kanun: string, tarih: string | null, offset = 0) {
  return query<Madde>(
    `SELECT ${alanlar} FROM madde m JOIN kanun k ON k.no=m.kanun_no
    WHERE ($1='' OR m.no=$1 OR to_tsvector('turkish',m.baslik || ' ' || m.metin) @@ websearch_to_tsquery('turkish',$1))
      AND ($2='' OR m.kanun_no=$2)
      AND ($3::date IS NULL OR (NOT m.kabul AND m.tarih<=$3 AND (m.bitis IS NULL OR m.bitis>$3) AND m.kontrol>=$3))
    ORDER BY (m.no=$1) DESC,m.kanun_no,length(m.no),m.no,m.kabul,m.tarih DESC LIMIT 31 OFFSET $4`,
    [q, kanun, tarih, offset],
  );
}
