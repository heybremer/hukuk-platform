import { planBilgisi } from "@/lib/odeme/planlar";
import Link from "next/link";
import {
  CalendarDays,
  FolderOpen,
  Users,
  Timer,
  Plus,
  ChevronRight,
  FileText,
  BookOpen,
  Landmark,
  Sparkles,
} from "lucide-react";
import { girisGerekli } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { kalanHak, aktifAbonelik, denemeHakki } from "@/lib/odeme";
import { davaListesi } from "@/lib/dava";
import { ajanda, saat } from "@/lib/ofis";
import { Ajanda } from "@/components/Ajanda";

export default async function Panel() {
  const k = await girisGerekli();
  const [ozet, son, liste, hak, plan] = await Promise.all([
    queryOne<{ dosya: number; kisi: number; durusma: number; sure: number }>(
      `SELECT
      (SELECT count(*) FROM dava WHERE buro_id=$1) dosya,
      (SELECT count(*) FROM muvekkil WHERE buro_id=$1) kisi,
      count(*) FILTER(WHERE tur='Duruşma' AND zaman>=now()) durusma,
      count(*) FILTER(WHERE tur='Süre' AND zaman<=now()+interval '7 days') sure
      FROM ajanda WHERE buro_id=$1 AND NOT tamam`,
      [k.buro_id],
    ),
    davaListesi(k.buro_id),
    ajanda(k.buro_id, true),
    denemeHakki(k.buro_id),
    aktifAbonelik(k.buro_id),
  ]);
  const istatistik = [
    ["Dosya", ozet!.dosya, FolderOpen, "/dosyalar"],
    ["Müvekkil", ozet!.kisi, Users, "/muvekkiller"],
    ["Gelecek duruşma", ozet!.durusma, CalendarDays, "/ajanda"],
    ["Kritik süre", ozet!.sure, Timer, "/ajanda"],
  ] as const;
  const araclar = [
    ["Mevzuat", BookOpen, "/mevzuat"],
    ["Emsal kararlar", Landmark, "/kararlar"],
    ["Dilekçe yaz", FileText, "/dilekceler"],
    ["Claude’a sor", Sparkles, "/asistan"],
  ] as const;
  return (
    <>
      <div className="ustluk">
        <div>
          <small className="soluk">
            {new Date().toLocaleDateString("tr-TR", { dateStyle: "full", timeZone: "Europe/Istanbul" })}
          </small>
          <h1>Merhaba, {k.ad_soyad.split(" ")[0]}</h1>
        </div>
        <Link className="dugme" href="/dosyalar#yeni">
          <Plus size={18} /> Yeni dosya
        </Link>
      </div>
      <div className="sayilar">
        {istatistik.map(([ad, n, Ikon, url]) => (
          <Link href={url} className="kart" key={ad}>
            <Ikon size={20} />
            <b>{n}</b>
            {ad}
          </Link>
        ))}
      </div>
      <div className="iki">
        <div>
          <div className="kart">
            <div className="ustluk">
              <h2>Son dosyalar</h2>
              <Link href="/dosyalar">Tümü</Link>
            </div>
            {son.length === 0 && (
              <div className="bos">
                <FolderOpen size={34} />
                <h3>İlk dosyanızı ekleyin</h3>
                <p>PDF, Word veya metin dosyasıyla başlayın.</p>
                <Link href="/dosyalar#yeni">Dosya seç →</Link>
              </div>
            )}
            {son.slice(0, 5).map((d) => (
              <Link className="satir" key={d.id} href={"/dava/" + d.id}>
                <FileText size={18} />
                <div>
                  <strong>{d.baslik}</strong>
                  <small>{saat(d.olusturma)}</small>
                </div>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
          <h2>Hızlı işlemler</h2>
          <div className="kisa">
            {araclar.map(([ad, Ikon, url]) => (
              <Link className="kart" href={url} key={ad}>
                <Ikon size={18} />
                {ad}
              </Link>
            ))}
          </div>
        </div>
        <div>
          <div className="kart">
            <div className="ustluk">
              <h2>Ajanda</h2>
              <Link href="/ajanda">Takvimi aç</Link>
            </div>
            <Ajanda liste={liste} />
            <Link className="dugme ikincil" href="/ajanda#ekle">
              + Kayıt ekle
            </Link>
          </div>
          <div className="kart paket">
            <h3>{plan ? planBilgisi(plan.plan).ad : "Deneme paketi"}</h3>
            {plan && (
              <p>
                {kalanHak(plan) === null
                  ? "Sınırsız analiz"
                  : kalanHak(plan) + " / " + planBilgisi(plan.plan).hak + " analiz hakkı kaldı"}
              </p>
            )}
            {!plan && (
              <p>
                {Math.max(0, hak.toplam - hak.kullanilan)} / {hak.toplam} analiz hakkı kaldı
              </p>
            )}
            <Link href="/abonelik">Aboneliği yönet →</Link>
          </div>
        </div>
      </div>
      <small className="soluk">
        Kritik süreler, tarihi geçmiş veya önümüzdeki 7 gün içinde dolacak açık kayıtlardır.
      </small>
    </>
  );
}
