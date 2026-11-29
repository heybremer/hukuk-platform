import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { queryOne } from "./db";

const COOKIE = "oturum";
const SURE_GUN = 14;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET en az 32 karakter olmalı");
  return new TextEncoder().encode(s);
}

export type Kullanici = {
  id: string;
  buro_id: string;
  ad_soyad: string;
  eposta: string;
  rol: "yonetici" | "avukat";
  buro_ad: string;
};

export async function sifreHashle(sifre: string) {
  return bcrypt.hash(sifre, 12);
}

export async function sifreDogrula(sifre: string, hash: string) {
  return bcrypt.compare(sifre, hash);
}

export async function oturumAc(kullaniciId: string) {
  const token = await new SignJWT({ sub: kullaniciId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SURE_GUN}d`)
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SURE_GUN * 24 * 3600,
  });
}

export async function oturumKapat() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function mevcutKullanici(): Promise<Kullanici | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return await queryOne<Kullanici>(
      `SELECT k.id, k.buro_id, k.ad_soyad, k.eposta, k.rol, b.ad AS buro_ad
         FROM kullanici k JOIN buro b ON b.id = k.buro_id
        WHERE k.id = $1`,
      [payload.sub],
    );
  } catch {
    return null;
  }
}

export async function girisGerekli(): Promise<Kullanici> {
  const k = await mevcutKullanici();
  if (!k) redirect("/giris");
  return k;
}

/** Platform yöneticileri (havale onaylayan kişiler) PLATFORM_YONETICILERI ortam değişkeninde virgülle listelenir. */
export function platformYoneticisiMi(k: Pick<Kullanici, "eposta"> | null): boolean {
  if (!k) return false;
  const liste = (process.env.PLATFORM_YONETICILERI ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return liste.includes(k.eposta.toLowerCase());
}
