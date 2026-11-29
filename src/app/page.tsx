import Link from "next/link";
import { redirect } from "next/navigation";
import { mevcutKullanici } from "@/lib/auth";

export default async function Anasayfa() {
  if (await mevcutKullanici()) redirect("/panel");
  return (
    <>
      <section className="kahraman">
        <h1>Dava dosyanızı yükleyin, gerisini birlikte okuyalım.</h1>
        <p className="soluk">
          İş hukuku ve ceza hukuku dosyalarınızı bir avukat gibi okur; riskleri ve karşı tarafın açıklarını
          Yargıtay kararlarıyla birlikte listeler, savunma taslağınızı hazırlar.
        </p>
        <Link className="dugme" href="/kayit">Ücretsiz deneyin</Link>{" "}
        <Link className="dugme ikincil" href="/giris">Giriş yapın</Link>
      </section>
      <div className="izgara">
        <div className="kart"><h3>1. Yükleyin</h3><p className="soluk">PDF veya Word dava dosyanızı sürükleyip bırakın.</p></div>
        <div className="kart"><h3>2. Riskleri görün</h3><p className="soluk">Süreler, deliller, usul hataları ve karşı tarafın zayıf noktaları önem sırasıyla.</p></div>
        <div className="kart"><h3>3. Savunmayı alın</h3><p className="soluk">İlgili içtihatlara dayanan, düzenlenebilir dilekçe taslağı.</p></div>
      </div>
    </>
  );
}
