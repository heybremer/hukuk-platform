import { notFound } from "next/navigation";
import { girisGerekli } from "@/lib/auth";
import { query } from "@/lib/db";
import { kisiler } from "@/lib/ofis";
import { DurumluForm, Gonder } from "@/components/Formlar";
import { hareketEkle } from "../ofis-actions";

const tl = (kurus: string) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(Number(kurus) / 100);

export default async function Finans() {
  const k = await girisGerekli();
  if (k.rol !== "yonetici") notFound();
  const [liste, kisilerim, toplamlar] = await Promise.all([
    query<{ id: string; ad: string; tur: string; kurus: string; aciklama: string; tarih: string }>(
      `SELECT h.id,m.ad,h.tur,h.kurus,h.aciklama,h.tarih::text
      FROM hareket h LEFT JOIN muvekkil m ON h.muvekkil_id=m.id AND m.buro_id=h.buro_id
      WHERE h.buro_id=$1 ORDER BY h.tarih DESC LIMIT 100`,
      [k.buro_id],
    ),
    kisiler(k.buro_id),
    query<{ tur: string; toplam: string }>(
      "SELECT tur,sum(kurus) toplam FROM hareket WHERE buro_id=$1 GROUP BY tur",
      [k.buro_id],
    ),
  ]);
  const turler = ["Tahsilat", "Gider", "Alacak"];
  return (
    <>
      <h1>Büro finansı</h1>
      <div className="izgara">
        {turler.map((t) => (
          <div key={t} className="kart">
            <small>Kaydedilen {t.toLocaleLowerCase("tr")} toplamı</small>
            <strong>{tl(toplamlar.find((r) => r.tur === t)?.toplam || "0")}</strong>
          </div>
        ))}
      </div>
      <div className="iki">
        <section className="kart">
          <h2>Son hareketler</h2>
          {!liste.length && <p>Henüz hareket eklenmedi.</p>}
          {liste.map((h) => (
            <div className="satir" key={h.id}>
              <div>
                {h.aciklama}
                <small>
                  {h.tarih} · {h.tur} · {h.ad}
                </small>
              </div>
              <strong>{tl(h.kurus)}</strong>
            </div>
          ))}
        </section>
        <section className="kart">
          <h2>Yeni hareket</h2>
          <DurumluForm action={hareketEkle}>
            <label>
              İşlem
              <select name="tur">
                {turler.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Tutar (TL)
              <input required name="tutar" inputMode="decimal" placeholder="0,00" />
            </label>
            <label>
              Tarih
              <input
                required
                name="tarih"
                type="date"
                defaultValue={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })}
              />
            </label>
            <label>
              Müvekkil
              <select name="muvekkil">
                <option value="">Seçilmedi</option>
                {kisilerim.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.ad}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Açıklama
              <input required name="aciklama" maxLength={200} />
            </label>
            <Gonder>Kaydet</Gonder>
          </DurumluForm>
        </section>
      </div>
    </>
  );
}
