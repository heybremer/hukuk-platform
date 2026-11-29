import Link from "next/link";
import { girisYap } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

export default function Giris() {
  return (
    <div className="kart dar">
      <h1>Giriş</h1>
      <DurumluForm action={girisYap}>
        <label htmlFor="eposta">E-posta</label>
        <input id="eposta" name="eposta" type="email" required autoComplete="email" />
        <label htmlFor="sifre">Şifre</label>
        <input id="sifre" name="sifre" type="password" required autoComplete="current-password" />
        <Gonder>Giriş yap</Gonder>
      </DurumluForm>
      <p className="soluk">Hesabınız yok mu? <Link href="/kayit">Ücretsiz deneyin</Link></p>
    </div>
  );
}
