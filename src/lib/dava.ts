import { z } from "zod";
import "server-only";
import { analizKaydet, HakTukendi } from "./odeme";
import { query, queryOne } from "./db";
import { alanTahmin, ilgiliKararlar } from "./kb";
import { AnalizHatasi, davaAnalizEt, kimlikleriCoz, type AnalizSonucu } from "./analiz";

export type Dava = {
  id: string;
  baslik: string;
  dosya_adi: string;
  taraf: string;
  durum: "yuklendi" | "analiz_ediliyor" | "tamamlandi" | "hata";
  hata: string | null;
  olusturma: string;
  kullanici_ad: string;
};

export async function davaListesi(buroId: string) {
  return query<Dava>(
    `SELECT d.id, d.baslik, d.dosya_adi, d.taraf, d.durum, d.hata, d.olusturma, k.ad_soyad AS kullanici_ad
       FROM dava d JOIN kullanici k ON k.id = d.kullanici_id
      WHERE d.buro_id = $1 ORDER BY d.olusturma DESC LIMIT 100`,
    [buroId],
  );
}

export async function davaGetir(buroId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  return queryOne<Dava & { metin: string }>(
    `SELECT d.*, k.ad_soyad AS kullanici_ad FROM dava d JOIN kullanici k ON k.id = d.kullanici_id
      WHERE d.buro_id = $1 AND d.id = $2`,
    [buroId, id],
  );
}

export async function sonAnaliz(davaId: string) {
  return queryOne<{ sonuc: AnalizSonucu; model: string; kullanilan_kararlar: string[]; olusturma: string }>(
    `SELECT sonuc, model, kullanilan_kararlar, olusturma FROM analiz WHERE dava_id = $1 ORDER BY olusturma DESC LIMIT 1`,
    [davaId],
  );
}

/**
 * Analizi çalıştırır ve sonucu kaydeder. Uzun sürebildiği için istek döngüsünün dışında başlatılır.
 * VARSAYIM: İlk sürüm tek sunuculu Node sürecinde çalışır. Ölçeklenince bir iş kuyruğuna
 * (ör. pg-boss) taşınmalıdır.
 */
export async function analiziCalistir(davaId: string) {
  const dava = await queryOne<{ metin: string; taraf: string; buro_id: string }>(
    `SELECT metin, taraf, buro_id FROM dava WHERE id = $1`,
    [davaId],
  );
  if (!dava) return;
  await query(`UPDATE dava SET durum = 'analiz_ediliyor', hata = NULL WHERE id = $1`, [davaId]);
  try {
    const kararlar = await ilgiliKararlar(dava.metin, alanTahmin(dava.metin));
    const cikti = await davaAnalizEt({ metin: dava.metin, taraf: dava.taraf, kararlar });
    const kullanilan = kimlikleriCoz(cikti.sonuc, kararlar);
    // [K#] kimliklerinin sırası, görüntülemede karar bilgisine geri çevirmek için saklanır.
    const sonuc = { ...cikti.sonuc, kullanilan_kararlar: kararlar.flatMap((k,i)=>kullanilan.includes(k.id)?["K"+(i+1)]:[]), _karar_sirasi: kararlar.map((k) => k.id) };
    await analizKaydet(dava.buro_id,async db=>{
      const kayit=await db.query(
        `WITH tamamlanan AS (
          UPDATE dava SET durum='tamamlandi' WHERE id=$1 AND durum='analiz_ediliyor' RETURNING id
        )
        INSERT INTO analiz(dava_id,sonuc,model,kullanilan_kararlar,giris_token,cikis_token)
        SELECT id,$2,$3,$4,$5,$6 FROM tamamlanan`,
        [davaId,sonuc,cikti.model,kullanilan,cikti.giris_token,cikti.cikis_token]
      );
      if(!kayit.rowCount) throw new Error("Dosya artık işlemde değil.");
    });
  } catch (e) {
    console.error("Analiz hatası", davaId);
    const mesaj = e instanceof AnalizHatasi || e instanceof HakTukendi ? e.message : "Analiz sırasında beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.";
    await query(`UPDATE dava SET durum = 'hata', hata = $2 WHERE id = $1`, [davaId, mesaj]);
  }
}
