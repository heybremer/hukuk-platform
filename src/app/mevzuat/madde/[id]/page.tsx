import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { girisGerekli } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { alanlar, type Madde } from "@/lib/mevzuat";
import { Favori, favoriler } from "@/components/Favori";
import { Kopyala, Yazdir } from "@/components/Yenile";

export default async function Detay({ params }: { params: Promise<{ id: string }> }) {
  const k = await girisGerekli();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const m = await queryOne<Madde & { guncel: string }>(
    `SELECT ${alanlar},k.kaynak guncel FROM madde m JOIN kanun k ON k.no=m.kanun_no WHERE m.id=$1`,
    [id],
  );
  if (!m) notFound();
  const [liste, fav] = await Promise.all([
    query<Madde>(
      `SELECT ${alanlar} FROM madde m JOIN kanun k ON k.no=m.kanun_no WHERE m.kanun_no=$1 AND m.no=$2 AND m.id<>$3 ORDER BY m.tarih DESC`,
      [m.kanun_no, m.no, id],
    ),
    favoriler(k.id),
  ]);
  const ad = m.kanun_no + " · Madde " + m.no + " " + m.baslik;
  return (
    <>
      <Link href={"/mevzuat/" + m.kanun_no}>← {m.ad}</Link>
      <div className="ustluk">
        <h1>{ad}</h1>
        <Favori tur="madde" hedef={id} baslik={ad} varMi={fav.some((f) => f.hedef === id)} />
      </div>
      <p className="bilgi">
        {m.kabul
          ? "TBMM kabul metni · " + m.tarih + " · Tarihsel arşiv. Yürürlükteki metni kontrol edin."
          : "Başlangıç " + m.tarih + " · Bitiş " + (m.bitis || "açık") + " · Son kontrol " + m.kontrol}
      </p>
      <article className="kart taslak">{m.metin}</article>
      <div className="eylemler">
        <a href={m.kaynak} target="_blank" rel="noreferrer">
          Kaynak metin ↗
        </a>
        <a href={m.guncel} target="_blank" rel="noreferrer">
          Güncel metni kontrol et ↗
        </a>
        <Link href={"/kararlar?q=" + m.kanun_no + "+" + m.no}>İlgili kararları ara</Link>
        <Kopyala metin={ad + "\n" + m.metin + "\n" + m.kaynak} />
        <Yazdir />
      </div>
      {liste.map((v) => (
        <details className="kart" key={v.id}>
          <summary>
            {v.tarih} · {v.kabul ? "Kabul" : "Sürüm"}
          </summary>
          <p className="duz">{v.metin}</p>
          <a href={v.kaynak}>Kaynak</a>
        </details>
      ))}
    </>
  );
}
