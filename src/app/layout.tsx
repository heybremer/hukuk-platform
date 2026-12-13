import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import "./calisma.css";
import { mevcutKullanici, platformYoneticisiMi } from "@/lib/auth";
import { Menu } from "@/components/Menu";

export const metadata: Metadata = {
  title: "Dava Asistanı — Avukatlar için dosya analizi",
  description: "Dava dosyanızı yükleyin; riskleri, açıkları ve savunma taslağını içtihatlarla birlikte alın.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const k = await mevcutKullanici();
  return (
    <html lang="tr">
      <body>
        {k ? (
          <Menu
            ad={k.ad_soyad}
            buro={k.buro_ad}
            yonetici={k.rol === "yonetici"}
            platform={platformYoneticisiMi(k)}
          >
            {children}
          </Menu>
        ) : (
          <>
            <header className="ust">
              <div className="ic">
                <Link href="/" className="logo">
                  <span className="amblem" aria-hidden="true">
                    §
                  </span>{" "}
                  Dava Asistanı
                </Link>
                <nav aria-label="Ana menü">
                  <Link href="/fiyatlandirma">Fiyatlandırma</Link>
                  <Link href="/giris">Giriş</Link>
                  <Link className="kayit-link" href="/kayit">
                    Ücretsiz dene
                  </Link>
                </nav>
              </div>
            </header>
            <main className="ic">{children}</main>
          </>
        )}
      </body>
    </html>
  );
}
