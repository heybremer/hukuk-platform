import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Calculator,
  FilePenLine,
  FileSearch,
  Landmark,
  ScanText,
  Sparkles,
  Users,
  Wallet,
  Search,
  ArrowRight,
} from "lucide-react";
import { mevcutKullanici } from "@/lib/auth";
import { denemeLimiti } from "@/lib/odeme/planlar";
import { Paketler } from "./Paketler";
import "./fiyatlandirma.css";

export const metadata = {
  title: "Planlar ve hizmetler | Dava Asistanı",
  description:
    "Avukatlar için aylık ve yıllık abonelikleri, analiz haklarını ve ortak büro araçlarını karşılaştırın.",
};

const hizmetler = [
  [
    FileSearch,
    "Dava dosyası analizi",
    "İş ve ceza dosyalarında olay sırasını, riskleri, eksik delilleri, süre ve usul konularını inceleyin. Savunma taslağı oluşturun.",
  ],
  [
    Sparkles,
    "Claude ile araştırma",
    "Dosyanıza soru sorun. Yanıtın dayandığı alıntıyı kaynak belgede kontrol edin ve önceki sorularınıza dönün.",
  ],
  [
    ScanText,
    "Belge okuma ve Türkçe OCR",
    "PDF, Word, TXT, metin içeren UDF, PNG ve JPEG belgelerini birlikte yükleyin. Taranmış sayfaları metne çevirin.",
  ],
  [
    Landmark,
    "Emsal karar arama",
    "Arşive aktarılan kararları mahkeme, daire, tarih, esas ve karar numarasıyla süzün. Yargıtay, Danıştay, AYM, UYAP ve AİHM aramalarına geçin.",
  ],
  [
    BookOpen,
    "Mevzuat kütüphanesi",
    "30 kanunun resmî bağlantısına ulaşın. TCK, CMK, İnfaz Kanunu ve İş Kanunu’nun arşive aktarılan TBMM kabul metinlerinde madde arayın.",
  ],
  [
    Search,
    "Genel arama ve favoriler",
    "Dosya, müvekkil ve kanunları tek kutudan bulun. Kanun, madde ve kararları kişisel favorilerinize kaydedin.",
  ],
  [
    FilePenLine,
    "Dilekçe editörü",
    "Sekiz şablondan yararlanın, dosyaya bağlı taslaklar hazırlayın ve sürümleri saklayın. Word indirin veya PDF olarak yazdırın.",
  ],
  [
    Calculator,
    "Hukuki hesaplamalar",
    "Basit faiz, fazla çalışma, izin ücreti, ihbar tazminatı ve kira artışını girdiğiniz oranlara göre hesaplayın.",
  ],
  [
    CalendarDays,
    "Duruşma ve görev takibi",
    "Duruşmaları, görüşmeleri ve süreleri takvime kaydedin. Ekibe görev atayın ve yaklaşan tarihleri panelde izleyin.",
  ],
  [
    Users,
    "Müvekkil ve ekip yönetimi",
    "Müvekkil iletişim bilgilerini ve notlarını dosyalarla ilişkilendirin. Büro yöneticisi olarak avukat ekleyin.",
  ],
  [
    Wallet,
    "Büro finansı",
    "Büro yöneticisi olarak tahsilat, gider ve alacak kayıtlarını müvekkillerle ilişkilendirin. Hareketleri ve toplamları izleyin.",
  ],
] as const;

export default async function Fiyatlandirma() {
  const k = await mevcutKullanici();
  const hak = denemeLimiti();
  const demo = !process.env.ANTHROPIC_API_KEY;
  return (
    <div className="tarife">
      <header>
        <h1>
          Büronuza uygun <em>planı seçin</em>
        </h1>
        <p>Tüm araçlar her planda. Ücret, büronuzun kullanacağı analiz sayısına göre değişir.</p>
      </header>
      <Paketler oturum={!!k} />
      <p className="vergi">Fiyatlara KDV dahildir. Ödeme büro başınadır. Otomatik yenileme yoktur.</p>
      {hak > 0 && !k && (
        <section className="denemeSeridi">
          <span>
            <strong>Ücretsiz deneme</strong> · Büro başına toplam {hak} analiz hakkı. Kart gerekmez.
          </span>
          <Link href="/kayit">
            Ücretsiz başlayın <ArrowRight size={17} />
          </Link>
        </section>
      )}
      {demo && (
        <p className="demoAciklama">
          <strong>Demo sürümü.</strong> Dosya analizleri örnek sonuç üretir. Claude ile soru yanıtlama bu ortamda
          kapalıdır.
        </p>
      )}
      <section id="hizmetler">
        <h2>Planlara dahil hizmetler</h2>
        <div className="hizmetler">
          {hizmetler.map(([Ikon, baslik, metin]) => (
            <article key={baslik}>
              <Ikon size={23} strokeWidth={1.6} aria-hidden />
              <h3>{baslik}</h3>
              <p>{metin}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="sorular">
        <h2>Sık sorulan sorular</h2>
        <details>
          <summary>Bir analiz hakkı hangi işlemlerde kullanılır?</summary>
          <p>
            Başarıyla tamamlanan her dosya analizi, yeniden analiz veya Claude yanıtı bir hak kullanır. Tek
            yüklemede toplam 20 MB’a kadar 12 belge seçebilirsiniz. Taranmış PDF’lerde belge başına en fazla 10
            sayfa OCR ile okunur. Arama, takvim, hesaplama ve dilekçe düzenleme hak tüketmez.
          </p>
        </details>
        <details>
          <summary>Yıllık planın avantajı nedir?</summary>
          <p>
            10 aylık ücretle 12 ay kullanırsınız. Yıllık analiz haklarının tamamı dönem başında tanımlanır. Yoğun
            aylarda daha fazla hak kullanabilirsiniz. Kullanılmayan haklar sonraki döneme devretmez.
          </p>
        </details>
        <details>
          <summary>Büromdaki diğer avukatlar için ek ödeme gerekir mi?</summary>
          <p>
            Hayır. Büro yöneticisi avukat ekleyebilir. Ekibiniz aynı analiz havuzunu, dosyaları ve takvimi
            paylaşır. Finans ve abonelik işlemlerini büro yöneticisi yürütür.
          </p>
        </details>
        <details>
          <summary>Mevzuat ve karar arşivi neleri kapsıyor?</summary>
          <p>
            TBMM kabul metinleri tarihsel belgelerdir. Sonraki değişiklikler için Mevzuat Bilgi Sistemi’ni kontrol
            edin. Tarihli arama, arşive ayrıca eklenen yürürlük sürümlerini kapsar. Karar araması yalnızca
            aktarılan ve doğrulanan kararları gösterir. Demo kararları kurgusaldır.
          </p>
        </details>
        <details>
          <summary>Ödeme ve yenileme nasıl yapılır?</summary>
          <p>
            Büro yöneticisi planı seçip fatura bilgilerini girer. Havale veya EFT ile yapılan ödeme onaylanınca
            abonelik başlar. Aktif aboneliğiniz varsa yeni dönem mevcut dönemin bitiminde başlar.
          </p>
        </details>
      </section>
      <Link href={k ? "/abonelik" : "/"}>← {k ? "Aboneliğe dön" : "Ana sayfaya dön"}</Link>
    </div>
  );
}
