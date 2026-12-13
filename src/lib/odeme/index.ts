import "server-only";
import { randomInt } from "node:crypto";
import type { PoolClient } from "pg";
import { pool, query, queryOne } from "../db";
import { planBilgisi,denemeLimiti,type PlanKodu,type YeniPlan } from "./planlar";

/**
 * Ödeme yalnızca havale/EFT ile alınır.
 * Akış: avukat plan seçer -> sistem "bekliyor" durumunda bir talep ve benzersiz ödeme kodu oluşturur ->
 * avukat bu kodu açıklamaya yazarak IBAN'a havale yapar -> platform yöneticisi /yonetim ekranında
 * ödemeyi görünce onaylar -> abonelik dönemi başlar. Otomatik yenileme yoktur; dönem bitmeden
 * yeni talep oluşturulur ve onaylanınca mevcut dönemin sonuna eklenir.
 */

export type FaturaBilgisi = {
  unvan: string;
  vergi_no: string;
  vergi_dairesi: string;
  adres: string;
};

export type Abonelik = {
  id: string;
  plan: PlanKodu;
  tutar: number;
  analiz_kullanilan:number;
  odeme_kodu: string;
  durum: "bekliyor" | "aktif" | "reddedildi";
  fatura: FaturaBilgisi;
  donem_baslangic: string | null;
  donem_sonu: string | null;
  aciklama: string | null;
  olusturma: string;
};

const ALANLAR = `id, plan, tutar, analiz_kullanilan, odeme_kodu, durum, fatura, donem_baslangic, donem_sonu, aciklama, olusturma`;

export function bankaBilgisi() {
  return {
    alici: process.env.BANKA_ALICI || "[Alıcı adı tanımlanmadı]",
    banka: process.env.BANKA_ADI || "[Banka tanımlanmadı]",
    iban: process.env.BANKA_IBAN || "[IBAN tanımlanmadı]",
  };
}

/** Şu anda geçerli olan (onaylı ve dönemi içinde) abonelik. */
export async function aktifAbonelik(buroId: string): Promise<Abonelik | null> {
  return queryOne<Abonelik>(
    `SELECT ${ALANLAR} FROM abonelik
      WHERE buro_id = $1 AND durum = 'aktif' AND donem_baslangic <= now() AND donem_sonu > now()
      ORDER BY donem_sonu DESC LIMIT 1`,
    [buroId],
  );
}

/** Erişimin sona ereceği en geç tarih (sıradaki onaylı dönemler dahil). */
export async function erisimSonu(buroId: string): Promise<Date | null> {
  const r = await queryOne<{ son: Date | null }>(
    `SELECT max(donem_sonu) AS son FROM abonelik WHERE buro_id = $1 AND durum = 'aktif'`,
    [buroId],
  );
  return r?.son ?? null;
}

export async function bekleyenTalep(buroId: string): Promise<Abonelik | null> {
  return queryOne<Abonelik>(
    `SELECT ${ALANLAR} FROM abonelik WHERE buro_id = $1 AND durum = 'bekliyor' ORDER BY olusturma DESC LIMIT 1`,
    [buroId],
  );
}

export async function abonelikGecmisi(buroId: string): Promise<Abonelik[]> {
  return query<Abonelik>(`SELECT ${ALANLAR} FROM abonelik WHERE buro_id = $1 ORDER BY olusturma DESC LIMIT 20`, [buroId]);
}

export async function denemeHakki(buroId: string): Promise<{ kullanilan: number; toplam: number }> {
  const toplam = denemeLimiti();
  const r = await queryOne<{ n: number }>(`SELECT deneme_kullanilan AS n FROM buro WHERE id = $1`, [buroId]);
  return { kullanilan: Number(r?.n ?? 0), toplam };
}

export function kalanHak(ab:Abonelik) {
  const limit=planBilgisi(ab.plan).hak;
  return limit===null?null:Math.max(0,limit-ab.analiz_kullanilan);
}
export async function analizIzni(buroId: string) {
  const ab=await aktifAbonelik(buroId);
  if(ab) return {izin:kalanHak(ab) !== 0,neden:"Bu dönemin analiz hakları tükendi."};
  const d=await denemeHakki(buroId);
  return {izin:d.kullanilan<d.toplam,neden:"Ücretsiz analiz haklarınız tükendi. Devam etmek için bir plan seçin."};
}

export class HakTukendi extends Error {}

// Sonuç ve hak tüketimi birlikte kaydedilir. Eşzamanlı son hak taleplerinde
// koşullu güncelleme tek bir işlemin başarılı olmasını sağlar.
export async function analizKaydet(buroId:string, kaydet:(db:PoolClient)=>Promise<void>) {
  const db=await pool.connect();
  try {
    await db.query("BEGIN");
    const {rows:[ab]}=await db.query<{id:string;plan:PlanKodu}>(
      `SELECT id,plan FROM abonelik WHERE buro_id=$1 AND durum='aktif'
      AND donem_baslangic<=now() AND donem_sonu>now() ORDER BY donem_sonu DESC LIMIT 1`,[buroId]);
    const hak=ab
      ?await db.query(`UPDATE abonelik SET analiz_kullanilan=analiz_kullanilan+1 WHERE id=$1
        AND ($2::int IS NULL OR analiz_kullanilan<$2)`,[ab.id,planBilgisi(ab.plan).hak])
      :await db.query("UPDATE buro SET deneme_kullanilan=deneme_kullanilan+1 WHERE id=$1 AND deneme_kullanilan<$2",[buroId,denemeLimiti()]);
    if(!hak.rowCount) throw new HakTukendi("Kalan analiz hakkınız yok. Abonelik sayfasını kontrol edin.");
    await kaydet(db);
    await db.query("COMMIT");
  } catch(error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

// Karışmaya açık karakterler (0/O, 1/I) çıkarıldı; havale açıklamasına elle yazılacak.
const KOD_HARFLERI = "ABCDEFGHJKLMNPRSTUVYZ23456789";
export function odemeKoduUret(): string {
  let k = "";
  for (let i = 0; i < 6; i++) k += KOD_HARFLERI[randomInt(KOD_HARFLERI.length)];
  return `DA-${k}`;
}

/** Havale talebi oluşturur; bekleyen bir talep varsa yenisi açılmaz, plan ve fatura bilgisi güncellenir. */
export async function havaleTalebiOlustur(p: {
  buroId: string;
  kullaniciId: string;
  plan: YeniPlan;
  fatura: FaturaBilgisi;
}): Promise<Abonelik> {
  const tutar = planBilgisi(p.plan).fiyat;
  const mevcut = await bekleyenTalep(p.buroId);
  if (mevcut) {
    return (await queryOne<Abonelik>(
      `UPDATE abonelik SET plan = $2, tutar = $3, fatura = $4 WHERE id = $1 AND durum='bekliyor' RETURNING ${ALANLAR}`,
      [mevcut.id, p.plan, tutar, p.fatura],
    ))!;
  }
  for (let deneme = 0; deneme < 5; deneme++) {
    const r = await queryOne<Abonelik>(
      `INSERT INTO abonelik (buro_id, talep_eden_id, plan, tutar, odeme_kodu, durum, fatura)
       VALUES ($1, $2, $3, $4, $5, 'bekliyor', $6)
       ON CONFLICT (odeme_kodu) DO NOTHING RETURNING ${ALANLAR}`,
      [p.buroId, p.kullaniciId, p.plan, tutar, odemeKoduUret(), p.fatura],
    );
    if (r) return r;
  }
  throw new Error("Ödeme kodu üretilemedi");
}

export async function talepIptal(buroId: string, id: string) {
  await query(`DELETE FROM abonelik WHERE id = $1 AND buro_id = $2 AND durum = 'bekliyor'`, [id, buroId]);
}

// ---- Platform yöneticisi işlemleri ----

export type YonetimTalebi = Abonelik & { buro_ad: string; talep_eden: string | null; talep_eden_eposta: string | null };

export async function talepler(durum: "bekliyor" | "aktif" | "reddedildi", limit = 100): Promise<YonetimTalebi[]> {
  return query<YonetimTalebi>(
    `SELECT a.id, a.plan, a.tutar, a.analiz_kullanilan, a.odeme_kodu, a.durum, a.fatura, a.donem_baslangic, a.donem_sonu, a.aciklama,
            a.olusturma, b.ad AS buro_ad, k.ad_soyad AS talep_eden, k.eposta AS talep_eden_eposta
       FROM abonelik a JOIN buro b ON b.id = a.buro_id LEFT JOIN kullanici k ON k.id = a.talep_eden_id
      WHERE a.durum = $1
      ORDER BY ${durum === "bekliyor" ? "a.olusturma ASC" : "a.karar_tarihi DESC"} LIMIT $2`,
    [durum, limit],
  );
}

/**
 * Havale görüldüğünde talebi onaylar. Dönem, büronun mevcut erişimi bitiyorsa onun sonundan,
 * bitmiyorsa bugünden başlar; böylece erken yenileme ödenen süreyi kaybettirmez.
 */
export async function talebiOnayla(id: string, yoneticiEposta: string): Promise<boolean> {
  const t = await queryOne<{ buro_id: string; plan: PlanKodu }>(
    `SELECT buro_id, plan FROM abonelik WHERE id = $1 AND durum = 'bekliyor'`,
    [id],
  );
  if (!t) return false;
  const son = await erisimSonu(t.buro_id);
  const baslangic = son && son > new Date() ? son : new Date();
  const bitis = new Date(baslangic);
  bitis.setMonth(bitis.getMonth() + planBilgisi(t.plan).donemAy);
  await query(
    `UPDATE abonelik SET durum = 'aktif', donem_baslangic = $2, donem_sonu = $3, onaylayan = $4, karar_tarihi = now()
      WHERE id = $1 AND durum = 'bekliyor'`,
    [id, baslangic, bitis, yoneticiEposta],
  );
  return true;
}

export async function talebiReddet(id: string, yoneticiEposta: string, neden: string) {
  await query(
    `UPDATE abonelik SET durum = 'reddedildi', aciklama = $3, onaylayan = $2, karar_tarihi = now()
      WHERE id = $1 AND durum = 'bekliyor'`,
    [id, yoneticiEposta, neden || null],
  );
}
