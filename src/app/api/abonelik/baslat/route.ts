import { NextResponse } from "next/server";
import { z } from "zod";
import { mevcutKullanici } from "@/lib/auth";
import { abonelikBaslat } from "@/lib/odeme";

const Sema = z.object({
  plan: z.enum(["aylik", "yillik"]),
  ad: z.string().trim().min(1),
  soyad: z.string().trim().min(1),
  tckn: z.string().regex(/^\d{11}$/),
  telefon: z.string().trim().min(10),
  sehir: z.string().trim().min(1),
  adres: z.string().trim().min(5),
});

export async function POST(req: Request) {
  const base = process.env.APP_URL || new URL(req.url).origin;
  const k = await mevcutKullanici();
  if (!k) return NextResponse.redirect(new URL("/giris", base), 303);
  if (k.rol !== "yonetici") return NextResponse.redirect(new URL("/abonelik", base), 303);

  const r = Sema.safeParse(Object.fromEntries(await req.formData()));
  if (!r.success) return NextResponse.redirect(new URL("/abonelik?durum=hata", base), 303);
  const { plan, ...fatura } = r.data;

  try {
    const sonuc = await abonelikBaslat({ buroId: k.buro_id, eposta: k.eposta, plan, fatura });
    if (sonuc.tur === "yonlendir") return NextResponse.redirect(new URL(sonuc.url, base), 303);
    return new NextResponse(sonuc.html, { headers: { "content-type": "text/html; charset=utf-8" } });
  } catch (e) {
    console.error("Abonelik başlatılamadı", e);
    return NextResponse.redirect(new URL("/abonelik?durum=hata", base), 303);
  }
}
