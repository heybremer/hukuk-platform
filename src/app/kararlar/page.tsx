import Link from "next/link";
import { z } from "zod";
import { girisGerekli } from "@/lib/auth";
import { kararAra, type Filtre } from "@/lib/kb";
import { query } from "@/lib/db";
import { Favori, favoriler } from "@/components/Favori";
import { Kopyala, Yazdir } from "@/components/Yenile";

const kaynaklar = [
  ["Yargıtay", "https://karararama.yargitay.gov.tr/"],
  ["Yargıtay İçtihat Merkezi", "https://www.yargitayictihatmerkezi.gov.tr/"],
  ["Danıştay", "https://karararama.danistay.gov.tr/"],
  ["AYM", "https://kararlarbilgibankasi.anayasa.gov.tr/"],
  ["UYAP Emsal", "https://emsal.uyap.gov.tr/"],
  ["AİHM", "https://hudoc.echr.coe.int/"],
];

export default async function Kararlar({ searchParams }: { searchParams: Promise<Filtre> }) {
  const k = await girisGerekli();
  const p: Filtre = Object.fromEntries(
    Object.entries(await searchParams).filter(([, v]) => typeof v === "string"),
  );
  const n = Math.max(1, Math.min(100000, parseInt(p.sayfa || "1") || 1));
  const url = (sayfa: number) => "?" + new URLSearchParams({ ...p, sayfa: String(sayfa) });
  const gecersiz =
    (p.ilk && !z.iso.date().safeParse(p.ilk).success) ||
    (p.son && !z.iso.date().safeParse(p.son).success) ||
    (p.id && !z.uuid().safeParse(p.id).success);
  const [liste, fav, alanlar] = await Promise.all([
    gecersiz ? [] : kararAra(p, n),
    favoriler(k.id),
    query<{ alan: string }>("SELECT DISTINCT alan FROM karar ORDER BY alan"),
  ]);
  const demo = !process.env.ANTHROPIC_API_KEY && p.demo === "1";
  return (
    <>
      <h1>Emsal kararlar</h1>
      <div className="sekmeler">
        {kaynaklar.map(([ad, url]) => (
          <a key={ad} href={url} target="_blank" rel="noreferrer">
            {ad} ↗
          </a>
        ))}
      </div>
      {!process.env.ANTHROPIC_API_KEY && (
        <p>
          <Link href={demo ? "/kararlar" : "/kararlar?demo=1"}>
            {demo ? "Doğrulanmış arşive dön" : "Demo kararlarını incele"}
          </Link>
        </p>
      )}
      {demo && <div className="bilgi">Bu kayıtlar kurgusaldır. Dilekçelerde kullanmayın.</div>}
      <form className="kart">
        {demo && <input type="hidden" name="demo" value="1" />}
        <label>
          Karar metninde ara
          <input type="search" name="q" defaultValue={p.q} placeholder='Ör. "fazla mesai" tanık' />
        </label>
        <div className="izgara">
          <label>
            Mahkeme veya daire
            <input name="mahkeme" defaultValue={p.mahkeme} />
          </label>
          <label>
            Hukuk alanı
            <select name="alan" defaultValue={p.alan}>
              <option value="">Tümü</option>
              {alanlar.map(({ alan }) => (
                <option key={alan} value={alan}>
                  {alan === "is" ? "İş hukuku" : alan === "ceza" ? "Ceza hukuku" : alan}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sıralama
            <select name="sira" defaultValue={p.sira}>
              <option value="">İlgililik</option>
              <option value="tarih">En yeni</option>
            </select>
          </label>
        </div>
        <details open={!!(p.esas || p.karar || p.ilk || p.son)}>
          <summary>Esas, karar numarası ve tarih</summary>
          <div className="izgara">
            <label>
              Esas no
              <input name="esas" defaultValue={p.esas} />
            </label>
            <label>
              Karar no
              <input name="karar" defaultValue={p.karar} />
            </label>
            <label>
              Başlangıç
              <input type="date" name="ilk" defaultValue={p.ilk} />
            </label>
            <label>
              Bitiş
              <input type="date" name="son" defaultValue={p.son} />
            </label>
          </div>
        </details>
        <button>Ara</button> <Link href="/kararlar">Temizle</Link>
      </form>
      {!liste.length && (
        <p className="kart">
          {gecersiz
            ? "Arama parametreleri geçersiz."
            : "Yerel arşivde eşleşen karar bulunamadı. Araştırmaya yukarıdaki resmî kaynaklarda devam edebilirsiniz."}
        </p>
      )}
      {liste.slice(0, 20).map((m) => (
        <details className="kart" key={m.id} open={!!p.id}>
          <summary>
            {m.konu} {m.ornek_veri && <span className="rozet orta">Örnek veri</span>}
            <small>
              {m.mahkeme} · E. {m.esas_no} · K. {m.karar_no} · {m.karar_tarihi} · {m.sonuc}
            </small>
          </summary>
          <p>{m.ozet}</p>
          <p className="duz">{m.tam_metin}</p>
          <p>{m.ilgili_mevzuat.join(", ")}</p>
          {!m.ornek_veri && (
            <div className="eylemler">
              <a href={m.kaynak_url!} rel="noreferrer" target="_blank">
                Kararın kaynağı ↗
              </a>
              <Favori tur="karar" hedef={m.id} baslik={m.konu} varMi={fav.some((f) => f.hedef === m.id)} />
              <Kopyala metin={m.tam_metin + "\n" + m.kaynak_url} />
              <Link href={"/dilekceler?karar=" + m.id}>Dilekçeye ekle</Link>
              <Yazdir />
            </div>
          )}
        </details>
      ))}
      <div className="ustluk">
        {n > 1 && <Link href={url(n - 1)}>← Önceki</Link>}
        {liste.length > 20 && <Link href={url(n + 1)}>Sonraki →</Link>}
      </div>
    </>
  );
}
