import Link from "next/link";
import { girisGerekli } from "@/lib/auth";
import { Favori, favoriler } from "@/components/Favori";

export default async function Favoriler() {
  const k = await girisGerekli();
  const liste = await favoriler(k.id);
  return (
    <>
      <h1>Favoriler</h1>
      <section className="kart">
        {!liste.length && <p>Kanunları, maddeleri ve kararları yer imi simgesiyle kaydedin.</p>}
        {liste.map((f) => (
          <div className="satir" key={f.tur + f.hedef}>
            <Link
              href={
                f.tur === "karar"
                  ? "/kararlar?id=" + f.hedef
                  : f.tur === "kanun"
                    ? "/mevzuat/" + f.hedef
                    : "/mevzuat/madde/" + f.hedef
              }
            >
              {f.baslik}
            </Link>
            <Favori {...f} varMi />
          </div>
        ))}
      </section>
    </>
  );
}
