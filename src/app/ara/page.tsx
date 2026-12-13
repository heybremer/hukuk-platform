import Link from "next/link";
import { girisGerekli } from "@/lib/auth";
import { query } from "@/lib/db";
import { katalog } from "@/lib/mevzuat";

export default async function Ara({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const k = await girisGerekli();
  const q = String((await searchParams).q || "")
    .trim()
    .slice(0, 150);
  const [bulunan, kanunlar] = await Promise.all([
    query<{ url: string; ad: string }>(
      `SELECT '/dava/'||id url,baslik ad FROM dava WHERE buro_id=$1 AND baslik ILIKE $2
      UNION ALL SELECT '/muvekkiller?id='||id,ad FROM muvekkil WHERE buro_id=$1 AND ad ILIKE $2 LIMIT 50`,
      [k.buro_id, "%" + q + "%"],
    ),
    katalog(q),
  ]);
  return (
    <>
      <h1>“{q}” için sonuçlar</h1>
      <div className="kart">
        {bulunan.map((b) => (
          <Link className="satir" key={b.url} href={b.url}>
            {b.ad}
          </Link>
        ))}
        {kanunlar.map((a) => (
          <Link key={a.no} className="satir" href={"/mevzuat/" + a.no}>
            {a.no} · {a.ad}
          </Link>
        ))}
        {!bulunan.length && !kanunlar.length && <p>Dosya, müvekkil veya kanun adı eşleşmedi.</p>}
        <div className="eylemler">
          <Link href={"/mevzuat?q=" + encodeURIComponent(q)}>Maddelerde ara →</Link>
          <Link href={"/kararlar?q=" + encodeURIComponent(q)}>Kararlarda ara →</Link>
        </div>
      </div>
    </>
  );
}
