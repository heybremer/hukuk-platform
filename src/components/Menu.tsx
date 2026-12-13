"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  FolderOpen,
  CalendarDays,
  BookOpen,
  Landmark,
  Bookmark,
  Contact,
  FilePenLine,
  Sparkles,
  Calculator,
  Users,
  Wallet,
  CreditCard,
  LogOut,
  PanelLeft,
  Scale,
  Menu as MenuIcon,
  X,
  Moon,
  Sun,
  Search,
} from "lucide-react";
import { cikisYap } from "@/app/actions";

export function Menu({
  ad,
  buro,
  yonetici,
  platform,
  children,
}: {
  ad: string;
  buro: string;
  yonetici: boolean;
  platform: boolean;
  children: React.ReactNode;
}) {
  const yol = usePathname();
  const [dar, daralt] = useState(false);
  const [mobil, ac] = useState(false);
  const [gece, tema] = useState(false);
  const sayfalar = [
    ["/panel", "Ana panel", LayoutDashboard],
    ["/dosyalar", "Dosyalarım", FolderOpen],
    ["/ajanda", "Takvim ve görevler", CalendarDays],
    ["/muvekkiller", "Müvekkiller", Contact],
    ["/asistan", "Claude asistanı", Sparkles],
    ["/kararlar", "Emsal kararlar", Landmark],
    ["/mevzuat", "Mevzuat", BookOpen],
    ["/favoriler", "Favoriler", Bookmark],
    ["/dilekceler", "Dilekçeler", FilePenLine],
    ["/hesap", "Hesaplamalar", Calculator],
    ["/abonelik", "Abonelik", CreditCard],
    ["/finans", "Büro finansı", Wallet],
    ["/buro", "Büro yönetimi", Users],
    ["/yonetim", "Ödemeler", CreditCard],
  ] as const;
  const etkin = yol.startsWith("/dava/") ? "/dosyalar" : "/" + yol.split("/")[1];
  return (
    <div className={["calisma", dar && "daralt", mobil && "acik", gece && "gece"].filter(Boolean).join(" ")}>
      {mobil && <button className="perde" onClick={() => ac(false)} aria-label="Menüyü kapat" />}
      <aside>
        <Link className="marka" href="/panel" onClick={() => ac(false)}>
          <Scale size={25} />
          <span>Dava Asistanı</span>
        </Link>
        <nav aria-label="Çalışma alanı">
          {sayfalar.map(([url, isim, Ikon], i) => {
            if (((url === "/buro" || url === "/finans") && !yonetici) || (url === "/yonetim" && !platform))
              return null;
            return (
              <div key={url}>
                {[4, 10].includes(i) && <hr />}
                <Link
                  onClick={() => ac(false)}
                  href={url}
                  title={isim}
                  aria-label={isim}
                  aria-current={etkin === url ? "page" : undefined}
                >
                  <Ikon size={18} />
                  <span>{isim}</span>
                </Link>
              </div>
            );
          })}
        </nav>
        <form action={cikisYap}>
          <button title="Çıkış" aria-label="Çıkış">
            <LogOut size={18} />
            <span>Çıkış</span>
          </button>
        </form>
      </aside>
      <div className="govde">
        <header className="arac">
          <button className="masa" aria-label="Menü genişliği" onClick={() => daralt(!dar)}>
            <PanelLeft />
          </button>
          <button className="cep" aria-label="Menü" onClick={() => ac(!mobil)}>
            {mobil ? <X /> : <MenuIcon />}
          </button>
          <form action="/ara">
            <Search size={17} />
            <input name="q" type="search" required placeholder="Büroda ara…" aria-label="Genel arama" />
          </form>
          <button aria-label="Temayı değiştir" onClick={() => tema(!gece)}>
            {gece ? <Sun /> : <Moon />}
          </button>
          <div className="kimlik">
            <strong>{ad}</strong>
            <small>{buro}</small>
          </div>
          <span className="profil" title={ad}>
            {ad.slice(0, 1).toLocaleUpperCase("tr")}
          </span>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
