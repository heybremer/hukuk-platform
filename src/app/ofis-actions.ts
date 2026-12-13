"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { girisGerekli } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import type { FormDurumu } from "./actions";

const baslik = z.string().trim().min(1).max(200);
const dava = z.union([z.literal(""), z.uuid()]);
const Kayit = z.object({
  baslik,
  dava,
  sorumlu: dava,
  tur: z.enum(["Duruşma", "Süre", "Görev", "Görüşme"]),
  zaman: z.iso.datetime({ local: true, precision: -1 }),
});
const Kisi = z.object({ ad: baslik, iletisim: z.string().trim().max(250), notlar: z.string().trim().max(3000) });
const Taslak = z.object({ baslik, dava, metin: z.string().trim().min(1).max(150000) });

export async function kayitEkle(_: FormDurumu, fd: FormData) {
  const k = await girisGerekli();
  const r = Kayit.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: "Tarih ve başlığı kontrol edin." };
  const v = r.data;
  const eklenen = await queryOne(
    `INSERT INTO ajanda(buro_id,dava_id,tur,baslik,zaman,sorumlu)
    SELECT $1,$2,$3,$4,$5::timestamp AT TIME ZONE 'Europe/Istanbul',$6
    WHERE ($2::uuid IS NULL OR EXISTS(SELECT FROM dava WHERE buro_id=$1 AND id=$2))
      AND ($6::uuid IS NULL OR EXISTS(SELECT FROM kullanici WHERE buro_id=$1 AND id=$6)) RETURNING id`,
    [k.buro_id, v.dava || null, v.tur, v.baslik, v.zaman, v.sorumlu || null],
  );
  if (!eklenen) return { hata: "Dosya bulunamadı." };
  redirect("/ajanda?ay=" + v.zaman.slice(0, 7));
}

export async function tamamla(id: string, tamam: boolean) {
  const k = await girisGerekli();
  await query("UPDATE ajanda SET tamam=$3 WHERE id=$1 AND buro_id=$2", [id, k.buro_id, tamam]);
  revalidatePath("/ajanda");
  revalidatePath("/panel");
}

export async function kisiEkle(_: FormDurumu, fd: FormData) {
  const k = await girisGerekli();
  const r = Kisi.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: "Ad, iletişim ve not alanlarını kontrol edin." };
  const v = r.data;
  const kisi = await queryOne<{ id: string }>(
    "INSERT INTO muvekkil(buro_id,ad,iletisim,notlar) VALUES ($1,$2,$3,$4) RETURNING id",
    [k.buro_id, v.ad, v.iletisim, v.notlar],
  );
  redirect("/muvekkiller?id=" + kisi!.id);
}

export async function taslakEkle(_: FormDurumu, fd: FormData) {
  const k = await girisGerekli();
  const r = Taslak.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: "Başlık ve dilekçe metnini kontrol edin." };
  const v = r.data;
  const sonuc = await queryOne<{ id: string }>(
    `INSERT INTO taslak(buro_id,dava_id,baslik,metin)
    SELECT $1,$2,$3,$4 WHERE $2::uuid IS NULL OR EXISTS(SELECT FROM dava WHERE buro_id=$1 AND id=$2) RETURNING id`,
    [k.buro_id, v.dava || null, v.baslik, v.metin],
  );
  if (!sonuc) return { hata: "Dosya bulunamadı." };
  redirect("/dilekceler?id=" + sonuc.id);
}

export async function favori(tur: string, hedef: string, ad: string, ekle: boolean) {
  const k = await girisGerekli();
  if (!["kanun", "madde", "karar"].includes(tur) || !/^[a-z0-9-]{1,40}$/i.test(hedef)) return;
  if (ekle)
    await query("INSERT INTO favori(kullanici_id,tur,hedef,baslik) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING", [
      k.id,
      tur,
      hedef,
      ad.slice(0, 300),
    ]);
  else await query("DELETE FROM favori WHERE kullanici_id=$1 AND tur=$2 AND hedef=$3", [k.id, tur, hedef]);
  revalidatePath("/", "layout");
}

const Hareket = z.object({
  aciklama: baslik,
  tur: z.enum(["Tahsilat", "Gider", "Alacak"]),
  muvekkil: dava,
  tarih: z.iso.date(),
  tutar: z.string().regex(/^\d{1,10}([.,]\d{1,2})?$/),
});
export async function hareketEkle(_: FormDurumu, fd: FormData) {
  const k = await girisGerekli();
  if (k.rol !== "yonetici") return { hata: "Yönetici yetkisi gerekiyor." };
  const r = Hareket.safeParse(Object.fromEntries(fd));
  if (!r.success) return { hata: "Tarih ve tutarı kontrol edin." };
  const v = r.data;
  const kurus = Math.round(Number(v.tutar.replace(",", ".")) * 100);
  if (!kurus) return { hata: "Tutar sıfırdan büyük olmalı." };
  const eklendi = await queryOne(
    `INSERT INTO hareket(buro_id,muvekkil_id,tur,kurus,aciklama,tarih)
    SELECT $1,$2,$3,$4,$5,$6 WHERE $2::uuid IS NULL OR EXISTS(SELECT FROM muvekkil WHERE id=$2 AND buro_id=$1) RETURNING id`,
    [k.buro_id, v.muvekkil || null, v.tur, kurus, v.aciklama, v.tarih],
  );
  if (!eklendi) return { hata: "Müvekkil bulunamadı." };
  redirect("/finans");
}
