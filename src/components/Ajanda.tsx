import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";
import { saat, type Kayit } from "@/lib/ofis";
import { tamamla } from "@/app/ofis-actions";

export function Ajanda({ liste }: { liste: Kayit[] }) {
  return (
    <div>
      {liste.length === 0 && <p className="soluk">Bekleyen kayıt yok.</p>}
      {liste.map((a) => (
        <div className="satir" key={a.id}>
          <div>
            <small className={!a.tamam && new Date(a.zaman) < new Date() ? "gec" : "soluk"}>
              {a.tur} · {saat(a.zaman)}
            </small>
            <div>{a.tamam ? <del>{a.baslik}</del> : <strong>{a.baslik}</strong>}</div>
            {a.kisi && <small>{a.kisi}</small>}
            {a.dosya && <Link href={"/dava/" + a.dava_id}>{a.dosya}</Link>}
          </div>
          <form action={tamamla.bind(null, a.id, !a.tamam)}>
            <button className="ikincil mini" aria-label={a.tamam ? "Geri al" : "Tamamla"}>
              {a.tamam ? <RotateCcw size={16} /> : <Check size={16} />}
            </button>
          </form>
        </div>
      ))}
    </div>
  );
}
