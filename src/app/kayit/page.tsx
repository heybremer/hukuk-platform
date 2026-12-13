import { denemeLimiti, planBilgisi, planGecerli, tl } from "@/lib/odeme/planlar";
import Link from "next/link";
import { kayitOl } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

export default async function Kayit({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const secim = planGecerli(plan) ? plan : null;
  const ek = secim ? "?plan=" + secim : "";
  return (
    <div className="kart dar">
      <h1>Hesap oluşturun</h1>
      {!secim && <p className="soluk">Büronuza {denemeLimiti()} ücretsiz analiz hakkı tanımlanır.</p>}
      {secim && (
        <p className="bilgi">
          {planBilgisi(secim).ad} · {tl(planBilgisi(secim).fiyat)}
          <br />
          <Link href="/fiyatlandirma">Planı değiştir</Link>
        </p>
      )}
      <DurumluForm action={kayitOl}>
        {secim && <input type="hidden" name="plan" value={secim} />}
        <label htmlFor="ad_soyad">Ad soyad</label>
        <input id="ad_soyad" name="ad_soyad" required />
        <label htmlFor="buro">Büro adı</label>
        <input id="buro" name="buro" required placeholder="ör. Yılmaz Hukuk Bürosu" />
        <label htmlFor="baro_sicil">Baro sicil no (isteğe bağlı)</label>
        <input id="baro_sicil" name="baro_sicil" />
        <label htmlFor="eposta">E-posta</label>
        <input id="eposta" name="eposta" type="email" required autoComplete="email" />
        <label htmlFor="sifre">Şifre (en az 8 karakter)</label>
        <input id="sifre" name="sifre" type="password" required minLength={8} autoComplete="new-password" />
        <Gonder>Hesap oluştur</Gonder>
      </DurumluForm>
      <p className="soluk">
        Zaten hesabınız var mı? <Link href={"/giris" + ek}>Giriş yapın</Link>
      </p>
    </div>
  );
}
