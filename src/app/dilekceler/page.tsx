import Link from "next/link";
import { z } from "zod";
import { girisGerekli } from "@/lib/auth";
import { dosyalar, saat } from "@/lib/ofis";
import { query, queryOne } from "@/lib/db";
import { davaGetir, sonAnaliz } from "@/lib/dava";
import { Editor } from "./Editor";

export default async function Dilekce({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; dava?: string; karar?: string }>;
}) {
  const k = await girisGerekli();
  const p = await searchParams;
  const [liste, surumler, secili, dava, karar] = await Promise.all([
    dosyalar(k.buro_id),
    query<{ id: string; baslik: string; tarih: string }>(
      "SELECT id,baslik,tarih FROM taslak WHERE buro_id=$1 ORDER BY tarih DESC LIMIT 100",
      [k.buro_id],
    ),
    p.id && z.uuid().safeParse(p.id).success
      ? queryOne<{ baslik: string; metin: string; dava_id: string }>(
          "SELECT * FROM taslak WHERE buro_id=$1 AND id=$2",
          [k.buro_id, p.id],
        )
      : null,
    p.dava ? davaGetir(k.buro_id, p.dava) : null,
    p.karar && z.uuid().safeParse(p.karar).success
      ? queryOne<{ mahkeme: string; esas_no: string; karar_no: string; kaynak_url: string }>(
          "SELECT * FROM karar WHERE id=$1 AND dogrulandi AND NOT ornek_veri",
          [p.karar],
        )
      : null,
  ]);
  const analiz = dava ? await sonAnaliz(dava.id) : null;
  const atif = karar
    ? "\n\n" + karar.mahkeme + ", E. " + karar.esas_no + ", K. " + karar.karar_no + "\n" + karar.kaynak_url
    : "";
  return (
    <>
      <h1 className="yazdirma-gizle">Dilekçeler</h1>
      <div className="iki">
        <Editor
          key={p.id || p.dava || p.karar || "yeni"}
          dosyalar={liste}
          dava={secili?.dava_id || dava?.id || ""}
          baslik={secili?.baslik || dava?.baslik || ""}
          metin={secili?.metin || (analiz && analiz.model !== "demo" ? analiz.sonuc.savunma_taslagi : "")}
          atif={atif}
        />
        <div className="kart yazdirma-gizle">
          <div className="ustluk">
            <h2>Kaydedilen sürümler</h2>
            <Link href="/dilekceler">+ Yeni</Link>
          </div>
          {surumler.length === 0 && <p className="soluk">Her kayıtta ayrı bir sürüm oluşturulur.</p>}
          {surumler.map((s) => (
            <Link key={s.id} className="satir" href={"/dilekceler?id=" + s.id}>
              <div>
                {s.baslik}
                <small>{saat(s.tarih)}</small>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
