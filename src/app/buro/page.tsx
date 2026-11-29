import { redirect } from "next/navigation";
import { girisGerekli } from "@/lib/auth";
import { query } from "@/lib/db";
import { avukatEkle } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

export default async function Buro() {
  const k = await girisGerekli();
  if (k.rol !== "yonetici") redirect("/panel");
  const uyeler = await query<{ id: string; ad_soyad: string; eposta: string; rol: string }>(
    `SELECT id, ad_soyad, eposta, rol FROM kullanici WHERE buro_id = $1 ORDER BY olusturma`,
    [k.buro_id],
  );
  return (
    <>
      <h1>{k.buro_ad}</h1>
      <p className="soluk">Büronuzdaki avukatlar aynı aboneliği ve dosya listesini paylaşır.</p>
      <div className="kart" style={{ padding: 0 }}>
        <table>
          <thead><tr><th>Ad soyad</th><th>E-posta</th><th>Rol</th></tr></thead>
          <tbody>
            {uyeler.map((u) => (
              <tr key={u.id}><td>{u.ad_soyad}</td><td>{u.eposta}</td><td>{u.rol === "yonetici" ? "Yönetici" : "Avukat"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="kart">
        <h2 style={{ marginTop: 0 }}>Avukat ekle</h2>
        <DurumluForm action={avukatEkle}>
          <div className="izgara" style={{ gap: 12 }}>
            <div><label htmlFor="ad_soyad">Ad soyad</label><input id="ad_soyad" name="ad_soyad" required /></div>
            <div><label htmlFor="eposta">E-posta</label><input id="eposta" name="eposta" type="email" required /></div>
            <div><label htmlFor="sifre">Geçici şifre</label><input id="sifre" name="sifre" type="text" required minLength={8} /></div>
          </div>
          <Gonder>Ekle</Gonder>
        </DurumluForm>
      </div>
    </>
  );
}
