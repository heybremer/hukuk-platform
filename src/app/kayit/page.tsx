import Link from "next/link";
import { kayitOl } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

export default function Kayit() {
  return (
    <div className="kart dar">
      <h1>Hesap oluşturun</h1>
      <p className="soluk">İlk {process.env.TRIAL_ANALYSES ?? 3} dosya analizi ücretsizdir.</p>
      <DurumluForm action={kayitOl}>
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
      <p className="soluk">Zaten hesabınız var mı? <Link href="/giris">Giriş yapın</Link></p>
    </div>
  );
}
