import { girisGerekli } from "@/lib/auth";
import { dosyalar, saat } from "@/lib/ofis";
import { query } from "@/lib/db";
import type { Kaynak } from "@/lib/kaynak";
import { DurumluForm, Gonder } from "@/components/Formlar";
import { sor } from "./actions";

export default async function Asistan({ searchParams }: { searchParams: Promise<{ dava?: string }> }) {
  const k = await girisGerekli();
  const dosya = (await searchParams).dava;
  const liste = await dosyalar(k.buro_id);
  const sorular = await query<{ id: string; soru: string; cevap: string; kaynaklar: Kaynak[]; tarih: string }>(
    `SELECT * FROM soru WHERE kullanici_id=$1 ORDER BY tarih DESC LIMIT 30`,
    [k.id],
  );
  const aktif = !!process.env.ANTHROPIC_API_KEY;
  return (
    <>
      <h1>Claude asistanı</h1>
      {!aktif && (
        <p className="bilgi">
          Bu ortamda Claude kapalı. Sunucuda ANTHROPIC_API_KEY tanımlandığında kaynaklı araştırma açılır.
        </p>
      )}
      <section className="kart">
        <DurumluForm action={sor}>
          <label>
            Araştırma kapsamı
            <select name="dava" defaultValue={dosya}>
              <option value="">Doğrulanmış kararlar ve güncel maddeler</option>
              {liste.map((d) => (
                <option key={d.id} value={d.id}>
                  Dosya · {d.baslik}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sorunuz
            <textarea
              required
              name="soru"
              rows={4}
              minLength={4}
              maxLength={3000}
              placeholder="Tanık beyanlarında hangi çelişkiler var?"
            />
          </label>
          {aktif && (
            <>
              <p className="soluk">
                Soru ve seçilen dosyanın ilk 65.000 karakteri Claude’a iletilir. Kimlik, telefon, IBAN ve e-posta
                için otomatik maskeleme uygulanır. İsim ve adresleri önceden kontrol edin. Her başarılı yanıt bir
                analiz hakkı kullanır.
              </p>
              <Gonder bekle="Kaynaklar inceleniyor…">Claude’a sor</Gonder>
            </>
          )}
        </DurumluForm>
      </section>
      {sorular.map((s) => (
        <article key={s.id} className="kart">
          <small>{saat(s.tarih)}</small>
          <h2>{s.soru}</h2>
          <p className="duz">{s.cevap}</p>
          {s.kaynaklar.map((a, i) => (
            <blockquote key={i}>
              <a href={a.url}>{a.ad}</a> · {a.alinti}
            </blockquote>
          ))}
        </article>
      ))}
    </>
  );
}
