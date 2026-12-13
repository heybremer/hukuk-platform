import Link from "next/link";
import { girisGerekli } from "@/lib/auth";
import { kisiler } from "@/lib/ofis";
import { query } from "@/lib/db";
import { DurumluForm, Gonder } from "@/components/Formlar";
import { kisiEkle } from "../ofis-actions";

export default async function Muvekkiller({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const k = await girisGerekli();
  const { id } = await searchParams;
  const [liste, davalar] = await Promise.all([
    kisiler(k.buro_id),
    query<{ id: string; baslik: string; muvekkil_id: string }>(
      "SELECT id,baslik,muvekkil_id FROM dava WHERE buro_id=$1 AND muvekkil_id IS NOT NULL",
      [k.buro_id],
    ),
  ]);
  return (
    <>
      <h1>Müvekkiller</h1>
      <div className="iki">
        <section>
          {liste.length === 0 && <p className="soluk">Henüz müvekkil eklenmedi.</p>}
          {liste.map((m) => (
            <details className="kart" key={m.id} open={m.id === id}>
              <summary>{m.ad}</summary>
              <p>{m.iletisim}</p>
              <p className="duz">{m.notlar}</p>
              {davalar
                .filter((d) => d.muvekkil_id === m.id)
                .map((d) => (
                  <p key={d.id}>
                    <Link href={"/dava/" + d.id}>{d.baslik}</Link>
                  </p>
                ))}
              <Link href={"/dosyalar?muvekkil=" + m.id + "#yeni"}>Dosya ekle →</Link>
            </details>
          ))}
        </section>
        <section className="kart">
          <h2>Yeni müvekkil</h2>
          <DurumluForm action={kisiEkle}>
            <label>
              Ad soyad veya unvan
              <input required name="ad" maxLength={200} />
            </label>
            <label>
              İletişim
              <input name="iletisim" maxLength={250} />
            </label>
            <label>
              Notlar
              <textarea name="notlar" rows={4} maxLength={3000} />
            </label>
            <Gonder>Kaydet</Gonder>
          </DurumluForm>
        </section>
      </div>
    </>
  );
}
