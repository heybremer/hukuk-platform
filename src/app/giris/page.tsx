import { planBilgisi, planGecerli, tl } from "@/lib/odeme/planlar";
import Link from "next/link";
import { girisYap } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

export default async function Giris({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const secim = planGecerli(plan) ? plan : null;
  const ek = secim ? "?plan=" + secim : "";
  return (
    <div className="kart dar">
      <h1>Giriş</h1>
      {secim && (
        <p className="bilgi">
          {planBilgisi(secim).ad} · {tl(planBilgisi(secim).fiyat)}
          <br />
          <Link href="/fiyatlandirma">Planı değiştir</Link>
        </p>
      )}
      <DurumluForm action={girisYap}>
        {secim && <input type="hidden" name="plan" value={secim} />}
        <label htmlFor="eposta">E-posta</label>
        <input id="eposta" name="eposta" type="email" required autoComplete="email" />
        <label htmlFor="sifre">Şifre</label>
        <input id="sifre" name="sifre" type="password" required autoComplete="current-password" />
        <Gonder>Giriş yap</Gonder>
      </DurumluForm>
      <p className="soluk">
        Hesabınız yok mu? <Link href={"/kayit" + ek}>Hesap oluşturun</Link>
      </p>
    </div>
  );
}
