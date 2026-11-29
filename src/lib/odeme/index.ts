import "server-only";
import { query, queryOne } from "../db";
import { PLANLAR, type PlanKodu } from "./planlar";
import { iyzicoBaslat, iyzicoSonucAl } from "./iyzico";

export type FaturaBilgisi = {
  ad: string;
  soyad: string;
  tckn: string;
  telefon: string;
  sehir: string;
  adres: string;
};

export type BaslatSonucu =
  | { tur: "yonlendir"; url: string }
  | { tur: "html"; html: string };

export const SAGLAYICI = (process.env.PAYMENT_PROVIDER || "demo") as "demo" | "iyzico";

export type Abonelik = {
  id: string;
  plan: PlanKodu;
  durum: string;
  saglayici: string;
  donem_sonu: string | null;
};

export async function aktifAbonelik(buroId: string): Promise<Abonelik | null> {
  return queryOne<Abonelik>(
    `SELECT id, plan, durum, saglayici, donem_sonu FROM abonelik
      WHERE buro_id = $1 AND durum IN ('aktif', 'iptal') AND donem_sonu > now()
      ORDER BY olusturma DESC LIMIT 1`,
    [buroId],
  );
}

export async function denemeHakki(buroId: string): Promise<{ kullanilan: number; toplam: number }> {
  const toplam = Number(process.env.TRIAL_ANALYSES ?? 3);
  const r = await queryOne<{ n: string }>(
    `SELECT count(*) AS n FROM analiz a JOIN dava d ON d.id = a.dava_id WHERE d.buro_id = $1`,
    [buroId],
  );
  return { kullanilan: Number(r?.n ?? 0), toplam };
}

/** Analiz yapılabilir mi? Aktif abonelik veya kalan deneme hakkı gerekir. */
export async function analizIzni(buroId: string): Promise<{ izin: boolean; neden?: string }> {
  if (await aktifAbonelik(buroId)) return { izin: true };
  const d = await denemeHakki(buroId);
  if (d.kullanilan < d.toplam) return { izin: true };
  return { izin: false, neden: `Ücretsiz ${d.toplam} analiz hakkınız doldu. Devam etmek için abonelik başlatın.` };
}

function donemSonu(plan: PlanKodu) {
  const d = new Date();
  d.setMonth(d.getMonth() + PLANLAR[plan].donemAy);
  return d;
}

export async function abonelikBaslat(params: {
  buroId: string;
  eposta: string;
  plan: PlanKodu;
  fatura: FaturaBilgisi;
}): Promise<BaslatSonucu> {
  const { buroId, plan } = params;
  const ab = await queryOne<{ id: string }>(
    `INSERT INTO abonelik (buro_id, plan, durum, saglayici) VALUES ($1, $2, 'bekliyor', $3) RETURNING id`,
    [buroId, plan, SAGLAYICI],
  );
  if (!ab) throw new Error("Abonelik kaydı oluşturulamadı");

  if (SAGLAYICI === "demo") {
    await abonelikAktiflestir(ab.id, `demo-${ab.id}`, plan);
    return { tur: "yonlendir", url: "/abonelik?durum=basarili" };
  }

  const { html, token } = await iyzicoBaslat({ ...params, abonelikId: ab.id });
  await query(`UPDATE abonelik SET saglayici_ref = $2, guncelleme = now() WHERE id = $1`, [ab.id, `token:${token}`]);
  return { tur: "html", html };
}

async function abonelikAktiflestir(id: string, ref: string, plan: PlanKodu) {
  await query(
    `UPDATE abonelik SET durum = 'aktif', saglayici_ref = $2, donem_sonu = $3, guncelleme = now() WHERE id = $1`,
    [id, ref, donemSonu(plan)],
  );
}

/** iyzico ödeme formundan dönüşte çağrılır. */
export async function iyzicoDonus(token: string): Promise<boolean> {
  const ab = await queryOne<{ id: string; plan: PlanKodu }>(
    `SELECT id, plan FROM abonelik WHERE saglayici_ref = $1 AND durum = 'bekliyor'`,
    [`token:${token}`],
  );
  if (!ab) return false;
  const sonuc = await iyzicoSonucAl(token);
  if (sonuc.basarili && sonuc.referans) {
    await abonelikAktiflestir(ab.id, sonuc.referans, ab.plan);
    return true;
  }
  await query(`UPDATE abonelik SET durum = 'odeme_hatasi', guncelleme = now() WHERE id = $1`, [ab.id]);
  return false;
}

export async function abonelikIptal(buroId: string) {
  // VARSAYIM: iyzico tarafında iptal için subscription.cancel çağrısı eklenmeli;
  // ilk sürümde dönem sonuna kadar erişim korunur ve yenileme durdurulmuş sayılır.
  await query(`UPDATE abonelik SET durum = 'iptal', guncelleme = now() WHERE buro_id = $1 AND durum = 'aktif'`, [buroId]);
}
