import { query } from "./db";

export type Kayit = {
  id: string;
  baslik: string;
  zaman: string;
  tur: string;
  dava_id: string | null;
  tamam: boolean;
  kisi: string | null;
  dosya: string | null;
};
export const saat = (d: string | Date) =>
  new Date(d).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });

export function ajanda(buro: string, panel = false) {
  return query<Kayit>(
    `SELECT a.*, k.ad_soyad kisi, d.baslik AS dosya FROM ajanda a LEFT JOIN kullanici k ON k.id=a.sorumlu AND k.buro_id=a.buro_id LEFT JOIN dava d ON d.id=a.dava_id AND d.buro_id=a.buro_id
    WHERE a.buro_id=$1 AND ($2=false OR NOT a.tamam) ORDER BY a.tamam, a.zaman, a.id LIMIT $3`,
    [buro, panel, panel ? 5 : null],
  );
}

export function dosyalar(buro: string) {
  return query<{ id: string; baslik: string }>(
    "SELECT id,baslik FROM dava WHERE buro_id=$1 ORDER BY olusturma DESC",
    [buro],
  );
}

export function kisiler(buro: string) {
  return query<{ id: string; ad: string; iletisim: string; notlar: string }>(
    "SELECT * FROM muvekkil WHERE buro_id=$1 ORDER BY ad",
    [buro],
  );
}
