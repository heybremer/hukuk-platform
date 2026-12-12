import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { mevcutKullanici, platformYoneticisiMi } from "@/lib/auth";
import { cikisYap } from "./actions";

export const metadata: Metadata = {
  title: "Dava Asistanı — Avukatlar için dosya analizi",
  description: "Dava dosyanızı yükleyin; riskleri, açıkları ve savunma taslağını içtihatlarla birlikte alın.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const k = await mevcutKullanici();
  return (
    <html lang="tr">
      <body>
        <header className="ust">
          <div className="ic">
            <Link href="/" className="logo"><span className="amblem" aria-hidden="true">§</span> Dava Asistanı</Link>
            <nav aria-label="Ana menü">
            {k ? (
              <>
                <Link href="/panel">Dosyalarım</Link>
                <Link href="/kararlar">Kararlar</Link>
                <Link href="/abonelik">Abonelik</Link>
                {k.rol === "yonetici" && <Link href="/buro">Büro</Link>}
                {platformYoneticisiMi(k) && <Link href="/yonetim">Ödemeler</Link>}
                <form action={cikisYap} style={{ margin: 0 }}>
                  <button className="ikincil" style={{ margin: 0, padding: "6px 12px" }}>Çıkış</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/giris">Giriş</Link>
                <Link className="kayit-link" href="/kayit">Ücretsiz dene</Link>
              </>
            )}
            </nav>
          </div>
        </header>
        <main className="ic">{children}</main>
      </body>
    </html>
  );
}
