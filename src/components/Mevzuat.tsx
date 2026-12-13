import Link from "next/link";
import { z } from "zod";
import { katalog, maddeAra } from "@/lib/mevzuat";
import { Favori, favoriler } from "./Favori";

export type Arama = { q?: string; tarih?: string; sayfa?: string };
export async function Mevzuat({ p, kullanici, no = "" }: { p: Arama; kullanici: string; no?: string }) {
  const q = String(p.q ?? "")
    .trim()
    .slice(0, 180);
  const tarih = z.iso.date().safeParse(p.tarih).data ?? null;
  const sayfa = Math.max(1, Math.min(10000, parseInt(p.sayfa || "1") || 1));
  const [kanunlar, maddeler, fav] = await Promise.all([
    katalog(no || q),
    no || q || tarih ? maddeAra(q, no, tarih, (sayfa - 1) * 30) : [],
    favoriler(kullanici),
  ]);
  const secili = kanunlar.find((k) => k.no === no);
  const url = (n: number) => "?" + new URLSearchParams({ q, tarih: tarih || "", sayfa: String(n) });
  return (
    <>
      {no && <Link href="/mevzuat">← Tüm kanunlar</Link>}
      <div className="ustluk">
        <h1>{secili ? secili.no + " · " + secili.ad : "Mevzuat"}</h1>
        <a target="_blank" rel="noreferrer" href={secili?.kaynak || "https://www.mevzuat.gov.tr/"}>
          Mevzuat Bilgi Sistemi ↗
        </a>
      </div>
      <form className="kart satir arama">
        <label>
          {no ? "Madde numarası veya içerik" : "Kanun, kısaltma veya madde metni"}
          <input name="q" defaultValue={q} placeholder={no ? "Ör. 86" : "Ör. TCK veya kıdem tazminatı"} />
        </label>
        <label>
          Yürürlük tarihi
          <input type="date" name="tarih" defaultValue={tarih || ""} />
        </label>
        <button>Ara</button>
      </form>
      {!no && /^\d{1,6}$/.test(q) && (
        <p>
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://www.tbmm.gov.tr/Yasama/Kanun-Sorgu-Sonuc?KanunNumarasi=" + q}
          >
            {q} sayılı kanunun kabul metnini TBMM’de ara ↗
          </a>
        </p>
      )}
      {!no && !tarih && sayfa === 1 && (
        <div className="izgara kitaplar">
          {kanunlar.map((k) => (
            <div className="kart satir" key={k.no}>
              <Link href={"/mevzuat/" + k.no}>
                <small>
                  {k.no} · {k.adet ? k.adet + " madde" : "Resmî bağlantı"}
                </small>
                <strong>{k.ad}</strong>
              </Link>
              <Favori
                tur="kanun"
                hedef={k.no}
                baslik={k.no + " · " + k.ad}
                varMi={fav.some((f) => f.tur === "kanun" && f.hedef === k.no)}
              />
            </div>
          ))}
        </div>
      )}
      {maddeler.some((m) => m.kabul) && (
        <p className="bilgi">
          TBMM kabul metinleri arşiv amaçlıdır. Sonraki değişiklikleri Mevzuat Bilgi Sistemi’nden kontrol edin.
        </p>
      )}
      {!!maddeler.length && (
        <section className="kart">
          {maddeler.slice(0, 30).map((m) => (
            <Link key={m.id} className="satir" href={"/mevzuat/madde/" + m.id}>
              <div>
                <small>
                  {m.kanun_no} · {m.kabul ? "Kabul metni" : "Yürürlük başlangıcı"} · {m.tarih}
                </small>
                <strong>
                  Madde {m.no} {m.baslik}
                </strong>
                <small>{m.metin.slice(0, 120)}…</small>
              </div>
              →
            </Link>
          ))}
        </section>
      )}
      {!maddeler.length && (no || tarih || !kanunlar.length) && (
        <p className="kart">
          {tarih ? "Bu tarih için doğrulanmış sürüm bulunamadı." : "Yerel arşivde eşleşen madde yok."}{" "}
          <a href={secili?.kaynak || "https://www.mevzuat.gov.tr/"}>Resmî kaynaktan araştırın ↗</a>
        </p>
      )}
      <div className="ustluk">
        {sayfa > 1 && <Link href={url(sayfa - 1)}>← Önceki</Link>}
        {maddeler.length > 30 && <Link href={url(sayfa + 1)}>Sonraki →</Link>}
      </div>
    </>
  );
}
