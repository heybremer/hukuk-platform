import Link from "next/link";
import { girisGerekli } from "@/lib/auth";
import {
  kalanHak,
  abonelikGecmisi,
  aktifAbonelik,
  bankaBilgisi,
  bekleyenTalep,
  denemeHakki,
  erisimSonu,
} from "@/lib/odeme";
import { paketler, planBilgisi, planGecerli, planKodu, tl } from "@/lib/odeme/planlar";
import { havaleTalebi, talepIptalEt } from "../actions";
import { DurumluForm, Gonder } from "@/components/Formlar";

const tarih = (d: string | Date | null) => (d ? new Date(d).toLocaleDateString("tr-TR") : "-");
const DURUM: Record<string, string> = {
  bekliyor: "Ödeme bekleniyor",
  aktif: "Onaylandı",
  reddedildi: "Reddedildi",
};

export default async function AbonelikSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string; plan?: string }>;
}) {
  const k = await girisGerekli();
  const { durum, plan } = await searchParams;
  const secim = planGecerli(plan) ? plan : "profesyonel_aylik";
  const [ab, bekleyen, deneme, son, gecmis] = await Promise.all([
    aktifAbonelik(k.buro_id),
    bekleyenTalep(k.buro_id),
    denemeHakki(k.buro_id),
    erisimSonu(k.buro_id),
    abonelikGecmisi(k.buro_id),
  ]);
  const banka = bankaBilgisi();
  const kalanGun = son ? Math.ceil((son.getTime() - Date.now()) / 86_400_000) : null;
  const sonReddedilen = !bekleyen && gecmis[0]?.durum === "reddedildi" ? gecmis[0] : undefined;

  return (
    <>
      <div className="ustluk">
        <h1>Abonelik</h1>
        <Link href="/fiyatlandirma">Planlar ve tüm hizmetler →</Link>
      </div>
      {durum === "hak_bitti" && <p className="hata">Döneminizin analiz hakları tükendi.</p>}
      {!process.env.ANTHROPIC_API_KEY && (
        <p className="bilgi">Demo ortamında analizler örnek sonuç üretir. Gerçek ödeme yapmayın.</p>
      )}
      {durum === "deneme_bitti" && (
        <div className="hata">Ücretsiz analiz hakkınız doldu. Devam etmek için bir plan seçin.</div>
      )}
      {sonReddedilen && (
        <div className="hata">
          {sonReddedilen.odeme_kodu} kodlu ödeme talebiniz onaylanmadı
          {sonReddedilen.aciklama ? `: ${sonReddedilen.aciklama}` : "."} Yeni bir talep oluşturabilirsiniz.
        </div>
      )}

      {ab ? (
        <div className="kart">
          <h2 style={{ marginTop: 0 }}>{planBilgisi(ab.plan).ad} plan aktif</h2>
          <p>
            {kalanHak(ab) === null
              ? "Sınırsız analiz"
              : kalanHak(ab) + " / " + planBilgisi(ab.plan).hak + " analiz hakkı kaldı."}
          </p>
          <p style={{ marginBottom: 0 }}>
            Erişiminiz <strong>{tarih(son)}</strong> tarihine kadar geçerli
            {kalanGun !== null && kalanGun <= 14 && (
              <>
                {" "}
                (<strong>{kalanGun} gün</strong> kaldı)
              </>
            )}
            . Abonelik otomatik yenilenmez; süre dolmadan yeni ödeme yaparsanız yeni dönem mevcut dönemin sonuna
            eklenir.
          </p>
        </div>
      ) : (
        <p className="soluk">
          Kullanılan ücretsiz analiz: {Math.min(deneme.kullanilan, deneme.toplam)} / {deneme.toplam}
        </p>
      )}

      {bekleyen ? (
        <div className="kart">
          <h2 style={{ marginTop: 0 }}>Havale bilgileri</h2>
          <p>
            <strong>{planBilgisi(bekleyen.plan).ad} plan</strong> için aşağıdaki hesaba{" "}
            <strong>{tl(bekleyen.tutar)}</strong> gönderin. Ödemeniz hesabımıza geçip onaylandığında abonelik
            başlar ve bu sayfada görünür (genellikle 1 iş günü).
          </p>
          <table>
            <tbody>
              <tr>
                <th>Alıcı</th>
                <td>{banka.alici}</td>
              </tr>
              <tr>
                <th>Banka</th>
                <td>{banka.banka}</td>
              </tr>
              <tr>
                <th>IBAN</th>
                <td style={{ fontFamily: "monospace", fontSize: 16 }}>{banka.iban}</td>
              </tr>
              <tr>
                <th>Tutar</th>
                <td>{tl(bekleyen.tutar)}</td>
              </tr>
              <tr>
                <th>Açıklama</th>
                <td>
                  <strong style={{ fontFamily: "monospace", fontSize: 18 }}>{bekleyen.odeme_kodu}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="bilgi">
            Havale açıklamasına yalnızca <strong>{bekleyen.odeme_kodu}</strong> kodunu yazın; ödemeniz bu kodla
            eşleştirilir.
          </div>
          <p className="soluk" style={{ fontSize: 14 }}>
            Fatura: {bekleyen.fatura.unvan} · {bekleyen.fatura.vergi_no} · Talep tarihi {tarih(bekleyen.olusturma)}
          </p>
          {k.rol === "yonetici" && (
            <form action={talepIptalEt.bind(null, bekleyen.id)}>
              <button className="ikincil">Talebi iptal et</button>
            </form>
          )}
        </div>
      ) : k.rol !== "yonetici" ? (
        !ab && <div className="bilgi">Aboneliği büronuzun yöneticisi başlatabilir.</div>
      ) : (
        <div className="kart">
          <h2 style={{ marginTop: 0 }}>{ab ? "Süreyi uzatın" : "Plan seçin"}</h2>
          <p className="soluk">
            Ödeme havale/EFT ile alınır. Planı seçip fatura bilgilerinizi girin; size IBAN ve ödeme kodu
            gösterilecek.
          </p>
          <DurumluForm action={havaleTalebi}>
            <div className="izgara">
              {paketler.map((paket) => (
                <div key={paket}>
                  {(["aylik", "yillik"] as const).map((donem) => {
                    const kod = planKodu(paket, donem);
                    const bilgi = planBilgisi(kod);
                    return (
                      <label key={kod} className="kart planSec">
                        <input type="radio" name="plan" value={kod} defaultChecked={kod === secim} required />
                        {bilgi.ad}
                        <div className="fiyat">{tl(bilgi.fiyat)}</div>
                        <small>
                          {bilgi.hak} analiz · {bilgi.donemAy} ay
                        </small>
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
            <small>
              KDV dahil toplam ücret. Haklar dönem başında tanımlanır ve büro içinde paylaşılır. Her başarılı
              analiz veya Claude yanıtı bir hak kullanır.
            </small>
            {ab && <p className="bilgi">Yeni planınız mevcut döneminiz sona erdiğinde başlar.</p>}
            <h3 style={{ marginTop: 20 }}>Fatura bilgileri</h3>
            <div className="izgara" style={{ gap: 12 }}>
              <div>
                <label htmlFor="unvan">Unvan / ad soyad</label>
                <input id="unvan" name="unvan" required defaultValue={k.buro_ad} />
              </div>
              <div>
                <label htmlFor="vergi_no">Vergi no veya T.C. kimlik no</label>
                <input id="vergi_no" name="vergi_no" required inputMode="numeric" pattern="\d{10,11}" />
              </div>
              <div>
                <label htmlFor="vergi_dairesi">Vergi dairesi</label>
                <input id="vergi_dairesi" name="vergi_dairesi" />
              </div>
            </div>
            <label htmlFor="adres">Fatura adresi</label>
            <textarea id="adres" name="adres" rows={2} required />
            <Gonder>Havale bilgilerini göster</Gonder>
          </DurumluForm>
        </div>
      )}

      {gecmis.length > 0 && (
        <>
          <h2>Ödeme geçmişi</h2>
          <div className="kart" style={{ padding: 0, overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Plan</th>
                  <th>Tutar</th>
                  <th>Durum</th>
                  <th>Dönem</th>
                </tr>
              </thead>
              <tbody>
                {gecmis.map((g) => (
                  <tr key={g.id}>
                    <td style={{ fontFamily: "monospace" }}>{g.odeme_kodu}</td>
                    <td>{planBilgisi(g.plan).ad}</td>
                    <td>{tl(g.tutar)}</td>
                    <td>
                      <span
                        className={`rozet ${g.durum === "aktif" ? "tamamlandi" : g.durum === "reddedildi" ? "hata" : "analiz_ediliyor"}`}
                      >
                        {DURUM[g.durum]}
                      </span>
                    </td>
                    <td>{g.donem_baslangic ? `${tarih(g.donem_baslangic)} – ${tarih(g.donem_sonu)}` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
