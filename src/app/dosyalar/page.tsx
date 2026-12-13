import { kisiler } from "@/lib/ofis";
import Link from "next/link";
import { girisGerekli } from "@/lib/auth";
import { davaListesi } from "@/lib/dava";
import { aktifAbonelik, denemeHakki } from "@/lib/odeme";
import { davaYukle } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

const DURUM_ADI: Record<string, string> = {
  yuklendi: "Yüklendi",
  analiz_ediliyor: "Analiz ediliyor",
  tamamlandi: "Hazır",
  hata: "Hata",
};

export default async function Dosyalar({ searchParams }: { searchParams: Promise<{ muvekkil?: string }> }) {
  const { muvekkil } = await searchParams;
  const k = await girisGerekli();
  const [davalar, abonelik, deneme] = await Promise.all([
    davaListesi(k.buro_id),
    aktifAbonelik(k.buro_id),
    denemeHakki(k.buro_id),
  ]);
  const musteriler = await kisiler(k.buro_id);
  const kalan = Math.max(0, deneme.toplam - deneme.kullanilan);

  return (
    <>
      <h1>Dosyalarım</h1>
      <p className="soluk">{k.buro_ad}</p>
      {!abonelik && (
        <div className={kalan > 0 ? "bilgi" : "hata"}>
          {kalan > 0
            ? `Deneme sürümündesiniz: ${kalan} ücretsiz analiz hakkınız kaldı.`
            : "Ücretsiz analiz hakkınız doldu."}{" "}
          <Link href="/abonelik">Abonelik planlarını görün</Link>
        </div>
      )}

      <div id="yeni" className="kart">
        <h2 style={{ marginTop: 0 }}>Yeni dava dosyası</h2>
        <DurumluForm action={davaYukle}>
          <label htmlFor="dosya">Dosya (PDF, DOCX, TXT, UDF, PNG veya JPEG · toplam 20 MB)</label>
          <input
            id="dosya"
            name="dosya"
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.udf,.png,.jpg,.jpeg"
            required
          />
          <div className="izgara" style={{ gap: 12 }}>
            <div>
              <label htmlFor="baslik">Dosya adı (isteğe bağlı)</label>
              <input id="baslik" name="baslik" placeholder="ör. Kaya - Kıdem tazminatı" />
            </div>
            <div>
              <label htmlFor="taraf">Müvekkilinizin tarafı</label>
              <select id="taraf" name="taraf" defaultValue="belirtilmedi">
                <option value="belirtilmedi">Dosyadan belirlensin</option>
                <option value="davacı işçi">Davacı işçi</option>
                <option value="davalı işveren">Davalı işveren</option>
                <option value="sanık">Sanık / şüpheli</option>
                <option value="katılan / müşteki">Katılan / müşteki</option>
              </select>
            </div>
          </div>
          <label htmlFor="muvekkil">Müvekkil</label>
          <select name="muvekkil" id="muvekkil" defaultValue={muvekkil}>
            <option value="">Seçilmedi</option>
            {musteriler.map((m) => (
              <option value={m.id} key={m.id}>
                {m.ad}
              </option>
            ))}
          </select>
          <p className="soluk">
            {process.env.ANTHROPIC_API_KEY
              ? "Belge metni temel maskelemeden sonra Claude’a gönderilir. Göndermeden önce kişisel verileri kontrol edin."
              : "Demo modu · Dosya metni yerel olarak işlenir."}
          </p>
          <small>OCR ile okunan belgelerde isim, tutar ve tarihleri aslıyla karşılaştırın.</small>
          <Gonder bekle="Dosya okunuyor...">Yükle ve analiz et</Gonder>
        </DurumluForm>
      </div>

      <h2>Dosyalar</h2>
      {davalar.length === 0 ? (
        <p className="soluk">Henüz dosya yüklenmedi.</p>
      ) : (
        <div className="kart" style={{ padding: 0, overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Dosya</th>
                <th className="gizle-mobil">Yükleyen</th>
                <th>Tarih</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {davalar.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/dava/${d.id}`}>{d.baslik}</Link>
                    <div className="soluk" style={{ fontSize: 13 }}>
                      {d.dosya_adi}
                    </div>
                  </td>
                  <td className="gizle-mobil">{d.kullanici_ad}</td>
                  <td>{new Date(d.olusturma).toLocaleDateString("tr-TR")}</td>
                  <td>
                    <span className={`rozet ${d.durum}`}>{DURUM_ADI[d.durum]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
