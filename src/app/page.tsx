import Link from "next/link";
import { redirect } from "next/navigation";
import { mevcutKullanici } from "@/lib/auth";

export default async function Anasayfa() {
  if (await mevcutKullanici()) redirect("/panel");
  return (
    <>
      <section className="kahraman">
        <div className="giris-metni">
          <p className="alanlar">İş hukuku <span aria-hidden="true">/</span> Ceza hukuku</p>
          <h1>Dava dosyanıza <em>yakından bakın.</em></h1>
          <p className="ozet">Dosyanızdaki riskleri ve karşı tarafın zayıf noktalarını inceleyin. İlgili kanunları araştırın ve savunma taslağınızı hazırlayın.</p>
          <div className="eylemler">
            <Link className="dugme" href="/kayit">Ücretsiz deneyin <span aria-hidden="true">→</span></Link>
            <Link href="/fiyatlandirma">Planlar ve hizmetler</Link>
          </div>
        </div>
        <figure className="ornek">
          <figcaption>Örnek dosya analizi</figcaption>
          <div className="rapor">
            <span className="rapor-turu">İş hukuku</span>
            <h2>Kıdem tazminatı</h2>
            <dl>
              <div><dt>İncelenen belge</dt><dd>Dava dilekçesi</dd></div>
              <div><dt>Uyuşmazlık</dt><dd>Fesih nedeni</dd></div>
            </dl>
            <div className="bulgu orta">
              <strong>Delil eksikliği</strong>
              <p>Fesih bildirimindeki tarih ile hizmet dökümünü karşılaştırın.</p>
            </div>
          </div>
        </figure>
      </section>
      <section id="isleyis" className="isleyis">
        <h2>Dosyadan savunmaya</h2>
        <ol>
          <li><h3>Dosyanızı yükleyin</h3><p>PDF, Word, UDF veya taranmış belgelerinizi ekleyip müvekkilinizin tarafını seçin.</p></li>
          <li><h3>Riskleri inceleyin</h3><p>Süreleri, delil eksiklerini ve usule ilişkin bulguları önem sırasıyla görün.</p></li>
          <li><h3>Taslağı düzenleyin</h3><p>Dilekçenizi düzenleyin, sürümleri kaydedin ve Word dosyası olarak indirin.</p></li>
        </ol>
      </section>
    </>
  );
}
