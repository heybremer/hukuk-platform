import { Bookmark } from "lucide-react";
import { favori } from "@/app/ofis-actions";
import { query } from "@/lib/db";

export async function favoriler(id: string) {
  return query<{ tur: string; hedef: string; baslik: string }>(
    "SELECT tur,hedef,baslik FROM favori WHERE kullanici_id=$1 ORDER BY tarih DESC",
    [id],
  );
}
export function Favori({
  tur,
  hedef,
  baslik,
  varMi,
}: {
  tur: string;
  hedef: string;
  baslik: string;
  varMi: boolean;
}) {
  return (
    <form action={favori.bind(null, tur, hedef, baslik, !varMi)}>
      <button
        className="ikincil mini"
        title={varMi ? "Favorilerden kaldır" : "Favorilere ekle"}
        aria-label={varMi ? "Favorilerden kaldır" : "Favorilere ekle"}
        aria-pressed={varMi}
      >
        <Bookmark fill={varMi ? "currentColor" : "none"} size={17} />
      </button>
    </form>
  );
}
