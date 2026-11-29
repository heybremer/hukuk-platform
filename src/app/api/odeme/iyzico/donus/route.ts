import { NextResponse } from "next/server";
import { iyzicoDonus } from "@/lib/odeme";

// iyzico ödeme formu tamamlandığında token'ı bu adrese POST eder.
export async function POST(req: Request) {
  const base = process.env.APP_URL || new URL(req.url).origin;
  const token = String((await req.formData()).get("token") ?? "");
  let ok = false;
  try {
    ok = token ? await iyzicoDonus(token) : false;
  } catch (e) {
    console.error("iyzico dönüşü işlenemedi", e);
  }
  return NextResponse.redirect(new URL(`/abonelik?durum=${ok ? "basarili" : "hata"}`, base), 303);
}
