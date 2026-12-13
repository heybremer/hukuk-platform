"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query, queryOne, pool } from "@/lib/db";
import { girisGerekli, oturumAc, oturumKapat, platformYoneticisiMi, sifreDogrula, sifreHashle } from "@/lib/auth";
import { DosyaHatasi, metinCikar } from "@/lib/extract";
import { analizIzni, havaleTalebiOlustur, talebiOnayla, talebiReddet, talepIptal } from "@/lib/odeme";
import { planGecerli } from "@/lib/odeme/planlar";
import { analiziCalistir, davaGetir } from "@/lib/dava";

export type FormDurumu = { hata?: string; basari?: string } | undefined;

const KayitSema = z.object({
  ad_soyad: z.string().trim().min(3, "Ad soyad en az 3 karakter olmalı"),
  buro: z.string().trim().min(2, "Büro adı gerekli"),
  eposta: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin"),
  baro_sicil: z.string().trim().optional(),
  sifre: z.string().min(8, "Şifre en az 8 karakter olmalı"),
});

export async function kayitOl(_: FormDurumu, fd: FormData): Promise<FormDurumu> {
  const r = KayitSema.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: r.error.issues[0].message };
  const v = r.data;
  if (await queryOne(`SELECT 1 FROM kullanici WHERE eposta = $1`, [v.eposta])) {
    return { hata: "Bu e-posta ile kayıtlı bir hesap var." };
  }
  const hash = await sifreHashle(v.sifre);
  const client = await pool.connect();
  let id: string;
  try {
    await client.query("BEGIN");
    const b = await client.query<{ id: string }>(`INSERT INTO buro (ad) VALUES ($1) RETURNING id`, [v.buro]);
    const k = await client.query<{ id: string }>(
      `INSERT INTO kullanici (buro_id, ad_soyad, eposta, sifre_hash, baro_sicil, rol) VALUES ($1,$2,$3,$4,$5,'yonetici') RETURNING id`,
      [b.rows[0].id, v.ad_soyad, v.eposta, hash, v.baro_sicil || null],
    );
    await client.query("COMMIT");
    id = k.rows[0].id;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  await oturumAc(id);
  const plan = fd.get("plan");
  redirect(planGecerli(plan) ? "/abonelik?plan=" + plan : "/panel");
}

export async function girisYap(_: FormDurumu, fd: FormData): Promise<FormDurumu> {
  const eposta = String(fd.get("eposta") ?? "").trim().toLowerCase();
  const sifre = String(fd.get("sifre") ?? "");
  const k = await queryOne<{ id: string; sifre_hash: string }>(`SELECT id, sifre_hash FROM kullanici WHERE eposta = $1`, [eposta]);
  if (!k || !(await sifreDogrula(sifre, k.sifre_hash))) return { hata: "E-posta veya şifre hatalı." };
  await oturumAc(k.id);
  const plan = fd.get("plan");
  redirect(planGecerli(plan) ? "/abonelik?plan=" + plan : "/panel");
}

export async function cikisYap() {
  await oturumKapat();
  redirect("/");
}

export async function davaYukle(_: FormDurumu, fd: FormData): Promise<FormDurumu> {
  const k = await girisGerekli();
  const belgeler = fd.getAll("dosya").filter((f): f is File => f instanceof File);
  const dosya = belgeler[0];
  if (belgeler.length > 12 || belgeler.reduce((t,f)=>t+f.size,0)>20*1024*1024) return { hata:"En fazla 12 belge ve toplam 20 MB yükleyebilirsiniz." };
  const kisi = String(fd.get("muvekkil") || "") || null;
  if (kisi && (!z.uuid().safeParse(kisi).success || !await queryOne("SELECT id FROM muvekkil WHERE id=$1 AND buro_id=$2",[kisi,k.buro_id]))) return { hata:"Müvekkil bulunamadı." };
  if (!(dosya instanceof File) || dosya.size === 0) return { hata: "Lütfen bir dosya seçin." };
  const izin = await analizIzni(k.buro_id);
  if (!izin.izin) return { hata: izin.neden };

  let metin: string;
  try {
    const parcalar = [];
    for (const belge of belgeler) {
      const icerik = await metinCikar(belge.name, Buffer.from(await belge.arrayBuffer()));
      parcalar.push(`Belge ${parcalar.length+1} · ${belge.name}\n${icerik}`);
    }
    metin = parcalar.join("\n\n");
  } catch (e) {
    if (e instanceof DosyaHatasi) return { hata: e.message };

    return { hata: "Dosya okunamadı. Dosyanın bozuk olmadığından emin olun." };
  }
  const baslik = String(fd.get("baslik") ?? "").trim() || dosya.name.replace(/\.[^.]+$/, "");
  const taraf = String(fd.get("taraf") ?? "belirtilmedi");
  const d = await queryOne<{ id: string }>(
    `INSERT INTO dava (buro_id, kullanici_id, baslik, dosya_adi, metin, taraf, muvekkil_id, durum)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'analiz_ediliyor') RETURNING id`,
    [k.buro_id, k.id, baslik.slice(0, 200), belgeler.map(b=>b.name).join(", "), metin, taraf, kisi],
  );
  after(() => analiziCalistir(d!.id));
  redirect(`/dava/${d!.id}`);
}

export async function yenidenAnaliz(davaId: string) {
  const k = await girisGerekli();
  const d = await davaGetir(k.buro_id, davaId);
  if (!d || d.durum === "analiz_ediliyor") return;
  const izin = await analizIzni(k.buro_id);
  if (!izin.izin) redirect("/abonelik?durum=hak_bitti");
  const baslat = await queryOne(`UPDATE dava SET durum='analiz_ediliyor' WHERE id=$1 AND buro_id=$2 AND durum<>'analiz_ediliyor' RETURNING id`,[davaId,k.buro_id]);
  if (!baslat) return;
  after(() => analiziCalistir(davaId));
  revalidatePath(`/dava/${davaId}`);
}

export async function davaSil(davaId: string) {
  const k = await girisGerekli();
  await query(`DELETE FROM dava WHERE id = $1 AND buro_id = $2`, [davaId, k.buro_id]);
  redirect("/panel");
}

const AvukatSema = z.object({
  ad_soyad: z.string().trim().min(3, "Ad soyad gerekli"),
  eposta: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin"),
  sifre: z.string().min(8, "Geçici şifre en az 8 karakter olmalı"),
});

export async function avukatEkle(_: FormDurumu, fd: FormData): Promise<FormDurumu> {
  const k = await girisGerekli();
  if (k.rol !== "yonetici") return { hata: "Bu işlem için yönetici yetkisi gerekir." };
  const r = AvukatSema.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: r.error.issues[0].message };
  if (await queryOne(`SELECT 1 FROM kullanici WHERE eposta = $1`, [r.data.eposta])) {
    return { hata: "Bu e-posta ile kayıtlı bir hesap var." };
  }
  await query(`INSERT INTO kullanici (buro_id, ad_soyad, eposta, sifre_hash, rol) VALUES ($1,$2,$3,$4,'avukat')`, [
    k.buro_id, r.data.ad_soyad, r.data.eposta, await sifreHashle(r.data.sifre),
  ]);
  revalidatePath("/buro");
  return { basari: `${r.data.ad_soyad} büronuza eklendi. Geçici şifreyi kendisiyle paylaşın.` };
}

const FaturaSema = z.object({
  unvan: z.string().trim().min(2, "Fatura unvanı gerekli"),
  vergi_no: z.string().trim().regex(/^\d{10,11}$/, "Vergi no 10, T.C. kimlik no 11 haneli olmalı"),
  vergi_dairesi: z.string().trim().optional().default(""),
  adres: z.string().trim().min(5, "Fatura adresi gerekli"),
});

export async function havaleTalebi(_: FormDurumu, fd: FormData): Promise<FormDurumu> {
  const k = await girisGerekli();
  if (k.rol !== "yonetici") return { hata: "Aboneliği büro yöneticisi başlatabilir." };
  const plan = fd.get("plan");
  if (!planGecerli(plan)) return { hata: "Lütfen bir plan seçin." };
  const r = FaturaSema.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: r.error.issues[0].message };
  await havaleTalebiOlustur({ buroId: k.buro_id, kullaniciId: k.id, plan, fatura: r.data });
  redirect("/abonelik");
}

export async function talepIptalEt(id: string) {
  const k = await girisGerekli();
  if (k.rol !== "yonetici") return;
  await talepIptal(k.buro_id, id);
  revalidatePath("/abonelik");
}

async function platformYoneticisi() {
  const k = await girisGerekli();
  if (!platformYoneticisiMi(k)) throw new Error("Yetkisiz işlem");
  return k;
}

export async function odemeOnayla(id: string) {
  const k = await platformYoneticisi();
  await talebiOnayla(id, k.eposta);
  revalidatePath("/yonetim");
}

export async function odemeReddet(id: string, fd: FormData) {
  const k = await platformYoneticisi();
  await talebiReddet(id, k.eposta, String(fd.get("neden") ?? "").trim());
  revalidatePath("/yonetim");
}
