import { query } from "@/lib/db";
import Link from "next/link";
import { girisGerekli } from "@/lib/auth";
import { ajanda, dosyalar } from "@/lib/ofis";
import { Ajanda } from "@/components/Ajanda";
import { DurumluForm, Gonder } from "@/components/Formlar";
import { kayitEkle } from "../ofis-actions";

export default async function Takvim({
  searchParams,
}: {
  searchParams: Promise<{ ay?: string; gun?: string; dava?: string }>;
}) {
  const k = await girisGerekli();
  const p = await searchParams;
  const [kayitlar, davalar] = await Promise.all([ajanda(k.buro_id), dosyalar(k.buro_id)]);
  const ekip = await query<{ id: string; ad_soyad: string }>(
    "SELECT id,ad_soyad FROM kullanici WHERE buro_id=$1 ORDER BY ad_soyad",
    [k.buro_id],
  );
  const tarih = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const bugun = tarih(new Date());
  const ay = p.ay && /^20\d\d-(0[1-9]|1[012])$/.test(p.ay) ? p.ay : bugun.slice(0, 7);
  const ilk = new Date(ay + "-01T12:00:00Z");
  const ayDegistir = (delta: number) =>
    tarih(new Date(Date.UTC(ilk.getUTCFullYear(), ilk.getUTCMonth() + delta, 1))).slice(0, 7);
  const gunler = new Date(Date.UTC(ilk.getUTCFullYear(), ilk.getUTCMonth() + 1, 0)).getUTCDate();
  const gun = p.gun && p.gun.startsWith(ay + "-") ? p.gun : "";
  const liste = kayitlar.filter((a) => tarih(new Date(a.zaman)).startsWith(gun || ay));
  return (
    <>
      <h1>Takvim ve görevler</h1>
      <p className="soluk">Türkiye saati · Açık kayıtlar ana panelde hatırlatılır.</p>
      <div className="iki">
        <div>
          <section className="kart">
            <div className="ustluk">
              <Link href={"/ajanda?ay=" + ayDegistir(-1)} aria-label="Önceki ay">
                ←
              </Link>
              <h2>{ilk.toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}</h2>
              <Link href={"/ajanda?ay=" + ayDegistir(1)} aria-label="Sonraki ay">
                →
              </Link>
            </div>
            <div className="takvim">
              {["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pa"].map((g) => (
                <small key={g}>{g}</small>
              ))}
              {Array.from({ length: gunler }, (_, i) => {
                const t = ay + "-" + String(i + 1).padStart(2, "0");
                const varMi = kayitlar.some((a) => !a.tamam && tarih(new Date(a.zaman)) === t);
                return (
                  <Link
                    key={t}
                    href={"/ajanda?ay=" + ay + "&gun=" + t}
                    style={{ gridColumnStart: i === 0 ? ilk.getUTCDay() || 7 : undefined }}
                    className={(varMi ? "dolu " : "") + (t === (gun || bugun) ? "secili" : "")}
                  >
                    {i + 1}
                  </Link>
                );
              })}
            </div>
          </section>
          <section className="kart">
            <div className="ustluk">
              <h2>{gun ? gun.split("-").reverse().join(".") : "Aylık kayıtlar"}</h2>
              {gun && <Link href={"/ajanda?ay=" + ay}>Tüm ay</Link>}
            </div>
            <Ajanda liste={liste} />
          </section>
        </div>
        <section className="kart" id="ekle">
          <h2>Kayıt ekle</h2>
          <DurumluForm action={kayitEkle}>
            <label>
              Kayıt türü
              <select name="tur">
                {["Duruşma", "Görev", "Süre", "Görüşme"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Başlık
              <input required maxLength={200} name="baslik" />
            </label>
            <label>
              Tarih ve saat
              <input required name="zaman" type="datetime-local" defaultValue={(gun || bugun) + "T10:00"} />
            </label>
            <label>
              İlgili dosya
              <select name="dava" defaultValue={p.dava}>
                <option value="">Seçilmedi</option>
                {davalar.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.baslik}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Sorumlu
              <select name="sorumlu">
                <option value="">Tüm büro</option>
                {ekip.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.ad_soyad}
                  </option>
                ))}
              </select>
            </label>
            <Gonder>Takvime ekle</Gonder>
          </DurumluForm>
        </section>
      </div>
    </>
  );
}
