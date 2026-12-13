import Link from "next/link";
import { notFound } from "next/navigation";
import { girisGerekli } from "@/lib/auth";
import { davaGetir, sonAnaliz } from "@/lib/dava";
import { kararlarById, type Karar } from "@/lib/kb";
import type { AnalizSonucu } from "@/lib/analiz";
import { davaSil, yenidenAnaliz } from "@/app/actions";
import { Kopyala, Yazdir, Yenile } from "@/components/Yenile";

const SEVIYE: Record<string, string> = { yuksek: "Yüksek", orta: "Orta", dusuk: "Düşük" };
const ALAN: Record<string, string> = { is: "İş hukuku", ceza: "Ceza hukuku", diger: "Diğer" };

type Bulgu = AnalizSonucu["riskler"][number];

/** Model "[K1]", "K1" veya "K1." döndürebilir; hepsini "K1" anahtarına indirger. */
const kAnahtar = (s: string) => s.match(/K\d+/)?.[0] ?? s;

function Bulgular({ liste, kararlar }: { liste: Bulgu[]; kararlar: Map<string, Karar> }) {
  if (liste.length === 0) return <p className="soluk">Tespit edilmedi.</p>;
  const sirali = [...liste].sort((a, b) => ["yuksek", "orta", "dusuk"].indexOf(a.seviye) - ["yuksek", "orta", "dusuk"].indexOf(b.seviye));
  return (
    <>
      {sirali.map((b, i) => (
        <div key={i} className={`bulgu ${b.seviye}`}>
          <h3>{b.baslik} <span className={`rozet ${b.seviye}`}>{SEVIYE[b.seviye]}</span></h3>
          <p style={{ margin: "4px 0" }}>{b.aciklama}</p>
          {b.oneri && <p style={{ margin: "4px 0" }}><strong>Öneri:</strong> {b.oneri}</p>}
          <p className="soluk" style={{ margin: "4px 0", fontSize: 14 }}>
            {b.dayanak && <>Dayanak: {b.dayanak}. </>}
            {b.ilgili_kararlar.map((kid) => kararlar.get(kAnahtar(kid))).filter(Boolean).map((k) => (
              <span key={k!.id}>İçtihat: {k!.mahkeme}, E. {k!.esas_no}, K. {k!.karar_no}. </span>
            ))}
          </p>
        </div>
      ))}
    </>
  );
}

export default async function DavaSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = await girisGerekli();
  const dava = await davaGetir(k.buro_id, id);
  if (!dava) notFound();
  const analiz = await sonAnaliz(id);
  const sonuc = analiz?.sonuc as (AnalizSonucu & { _karar_sirasi?: string[] }) | undefined;

  // [K#] -> karar eşlemesi
  const sira = sonuc?._karar_sirasi ?? [];
  const kararListesi = await kararlarById(sira);
  const byId = new Map(kararListesi.map((x) => [x.id, x]));
  const kMap = new Map<string, Karar>();
  sira.forEach((kid, i) => byId.get(kid) && kMap.set(`K${i + 1}`, byId.get(kid)!));
  const kullanilan = [...new Set((sonuc?.kullanilan_kararlar ?? []).map(kAnahtar))].map((x) => kMap.get(x)).filter(Boolean) as Karar[];

  return (
    <>
      <p className="yazdirma-gizle"><Link href="/dosyalar">← Dosyalar</Link></p>
      <h1>{dava.baslik}</h1>
      <p className="soluk">{dava.dosya_adi} · {dava.kullanici_ad} · {new Date(dava.olusturma).toLocaleString("tr-TR")}</p>

      <div className="sekmeler yazdirma-gizle">
        <Link href={"/asistan?dava="+id}>Dosyaya soru sor</Link>
        <Link href={"/ajanda?dava="+id}>Takvime ekle</Link>
        <Link href={"/dilekceler?dava="+id}>Dilekçeyi düzenle</Link>
      </div>
      <details className="kart yazdirma-gizle"><summary>Belge metnini göster</summary><p className="duz">{dava.metin}</p></details>
      {dava.durum === "analiz_ediliyor" && (
        <div className="bilgi">
          <Yenile />
          Dosyanız okunuyor ve analiz ediliyor. Uzun dosyalarda bu birkaç dakika sürebilir; sayfa kendiliğinden yenilenecek.
        </div>
      )}
      {dava.durum === "hata" && <div className="hata">{dava.hata}</div>}

      <div className="yazdirma-gizle" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {dava.durum !== "analiz_ediliyor" && (
          <form action={yenidenAnaliz.bind(null, dava.id)}>
            <button className="ikincil">{analiz ? "Yeniden analiz et" : "Analiz et"}</button>
          </form>
        )}
        {sonuc && <Yazdir />}
        {sonuc && <Kopyala metin={sonuc.savunma_taslagi} />}
        <form action={davaSil.bind(null, dava.id)}>
          <button className="ikincil">Dosyayı sil</button>
        </form>
      </div>

      {sonuc && analiz && (
        <>
          {analiz.model === "demo" && <div className="hata">Demo mod: Claude API anahtarı tanımlı değil, bu çıktı gerçek bir analiz değildir.</div>}
          <div className="kart" style={{ marginTop: 20 }}>
            <p style={{ marginTop: 0 }}>
              <span className="rozet">{ALAN[sonuc.hukuk_alani]}</span>{" "}
              <span className="rozet">Müvekkil: {sonuc.muvekkil_tarafi}</span>
            </p>
            <p>{sonuc.ozet}</p>
          </div>

          <h2>Riskler ({sonuc.riskler.length})</h2>
          <div className="kart"><Bulgular liste={sonuc.riskler} kararlar={kMap} /></div>

          <h2>Karşı tarafın açıkları ({sonuc.aciklar.length})</h2>
          <div className="kart"><Bulgular liste={sonuc.aciklar} kararlar={kMap} /></div>

          <div className="izgara">
            <div className="kart">
              <h3>Süre ve usul kontrolü</h3>
              <ul className="sade">{sonuc.sure_ve_usul.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </div>
            <div className="kart">
              <h3>Eksik belge ve deliller</h3>
              <ul className="sade">{sonuc.eksik_belgeler.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </div>
          </div>

          {sonuc.olaylar.length > 0 && (
            <>
              <h2>Olay çizelgesi</h2>
              <div className="kart" style={{ padding: 0 }}>
                <table><tbody>
                  {sonuc.olaylar.map((o, i) => <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{o.tarih}</td><td>{o.olay}</td></tr>)}
                </tbody></table>
              </div>
            </>
          )}

          <h2>Savunma taslağı</h2>
          <div className="kart taslak">{sonuc.savunma_taslagi}</div>

          <h2>Dayanılan kararlar</h2>
          <div className="kart">
            {kullanilan.length === 0 ? <p className="soluk">Bilgi tabanında bu dosyayla eşleşen karar bulunamadı.</p> :
              kullanilan.map((x) => (
                <div key={x.id} style={{ marginBottom: 14 }}>
                  <strong>{x.mahkeme}</strong>, E. {x.esas_no}, K. {x.karar_no}, {x.karar_tarihi}
                  {x.ornek_veri && <span className="rozet orta" style={{ marginLeft: 6 }}>Örnek veri</span>}
                  <div>{x.konu}</div>{x.kaynak_url && <a href={x.kaynak_url} target="_blank" rel="noreferrer">Kaynağı aç ↗</a>}
                  <div className="soluk" style={{ fontSize: 14 }}>{x.ozet}</div>
                </div>
              ))}
          </div>

          {sonuc.uyarilar.length > 0 && (
            <div className="bilgi">
              <strong>Doğrulanması gerekenler:</strong>
              <ul className="sade">{sonuc.uyarilar.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </div>
          )}
          <p className="soluk" style={{ fontSize: 13 }}>
            Bu çıktı yapay zekâ ile hazırlanmış bir çalışma taslağıdır; hukuki görüş yerine geçmez. Nihai değerlendirme ve
            sorumluluk dosyanın avukatına aittir. Model: {analiz.model} · {new Date(analiz.olusturma).toLocaleString("tr-TR")}
          </p>
        </>
      )}
    </>
  );
}
