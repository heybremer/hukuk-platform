import { notFound } from "next/navigation";
import { girisGerekli, platformYoneticisiMi } from "@/lib/auth";
import { talepler, type YonetimTalebi } from "@/lib/odeme";
import { planBilgisi, tl } from "@/lib/odeme/planlar";
import { odemeOnayla, odemeReddet } from "../actions";

const tarih = (d: string | null) => (d ? new Date(d).toLocaleDateString("tr-TR") : "-");

function Satir({ t, islem }: { t: YonetimTalebi; islem: boolean }) {
  return (
    <tr>
      <td><strong style={{ fontFamily: "monospace" }}>{t.odeme_kodu}</strong><div className="soluk" style={{ fontSize: 13 }}>{tarih(t.olusturma)}</div></td>
      <td>{t.buro_ad}<div className="soluk" style={{ fontSize: 13 }}>{t.talep_eden} · {t.talep_eden_eposta}</div></td>
      <td>{planBilgisi(t.plan).ad}<div><strong>{tl(t.tutar)}</strong></div></td>
      <td style={{ fontSize: 13 }}>{t.fatura.unvan}<br />{t.fatura.vergi_no} {t.fatura.vergi_dairesi}<br />{t.fatura.adres}</td>
      <td>
        {islem ? (
          <>
            <form action={odemeOnayla.bind(null, t.id)}><button style={{ marginTop: 0 }}>Ödeme geldi, onayla</button></form>
            <form action={odemeReddet.bind(null, t.id)} style={{ marginTop: 8 }}>
              <input name="neden" placeholder="Red nedeni (isteğe bağlı)" />
              <button className="ikincil" style={{ marginTop: 6 }}>Reddet</button>
            </form>
          </>
        ) : t.durum === "aktif" ? (
          `${tarih(t.donem_baslangic)} – ${tarih(t.donem_sonu)}`
        ) : (
          t.aciklama ?? "Reddedildi"
        )}
      </td>
    </tr>
  );
}

function Tablo({ liste, islem }: { liste: YonetimTalebi[]; islem: boolean }) {
  if (liste.length === 0) return <p className="soluk">Kayıt yok.</p>;
  return (
    <div className="kart" style={{ padding: 0, overflowX: "auto" }}>
      <table>
        <thead><tr><th>Kod</th><th>Büro</th><th>Plan</th><th>Fatura</th><th>{islem ? "İşlem" : "Dönem / not"}</th></tr></thead>
        <tbody>{liste.map((t) => <Satir key={t.id} t={t} islem={islem} />)}</tbody>
      </table>
    </div>
  );
}

export default async function Yonetim() {
  const k = await girisGerekli();
  if (!platformYoneticisiMi(k)) notFound();
  const [bekleyen, onaylanan, reddedilen] = await Promise.all([talepler("bekliyor"), talepler("aktif", 30), talepler("reddedildi", 20)]);
  return (
    <>
      <h1>Havale ödemeleri</h1>
      <p className="soluk">Banka hesabınıza gelen havaleleri açıklamadaki ödeme koduyla eşleştirip onaylayın. Onaylanan büronun aboneliği hemen başlar.</p>
      <h2>Bekleyen ({bekleyen.length})</h2>
      <Tablo liste={bekleyen} islem />
      <h2>Son onaylananlar</h2>
      <Tablo liste={onaylanan} islem={false} />
      <h2>Reddedilenler</h2>
      <Tablo liste={reddedilen} islem={false} />
    </>
  );
}
