import { girisGerekli } from "@/lib/auth";
import { aktifAbonelik, denemeHakki, SAGLAYICI } from "@/lib/odeme";
import { PLANLAR, tl } from "@/lib/odeme/planlar";
import { abonelikIptalEt } from "../actions";

const MESAJ: Record<string, [string, string]> = {
  basarili: ["basari", "Aboneliğiniz başlatıldı. İyi çalışmalar!"],
  hata: ["hata", "Ödeme tamamlanamadı. Kart bilgilerinizi kontrol edip tekrar deneyin."],
  deneme_bitti: ["hata", "Ücretsiz analiz hakkınız doldu. Devam etmek için bir plan seçin."],
};

export default async function AbonelikSayfasi({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const k = await girisGerekli();
  const { durum } = await searchParams;
  const [ab, deneme] = await Promise.all([aktifAbonelik(k.buro_id), denemeHakki(k.buro_id)]);
  const m = durum ? MESAJ[durum] : undefined;

  return (
    <>
      <h1>Abonelik</h1>
      {m && <div className={m[0]}>{m[1]}</div>}
      {SAGLAYICI === "demo" && (
        <div className="bilgi">Demo ödeme modu açık: plan seçildiğinde gerçek ödeme alınmadan abonelik başlatılır.</div>
      )}

      {ab ? (
        <div className="kart">
          <h2 style={{ marginTop: 0 }}>{PLANLAR[ab.plan].ad} plan {ab.durum === "iptal" ? "(iptal edildi)" : "aktif"}</h2>
          <p>
            {ab.durum === "iptal" ? "Erişiminiz şu tarihe kadar sürer: " : "Sonraki yenileme: "}
            <strong>{ab.donem_sonu ? new Date(ab.donem_sonu).toLocaleDateString("tr-TR") : "-"}</strong>
          </p>
          {ab.durum === "aktif" && k.rol === "yonetici" && (
            <form action={abonelikIptalEt}><button className="ikincil">Yenilemeyi iptal et</button></form>
          )}
        </div>
      ) : (
        <>
          <p className="soluk">Kullanılan ücretsiz analiz: {deneme.kullanilan} / {deneme.toplam}</p>
          {k.rol !== "yonetici" ? (
            <div className="bilgi">Aboneliği büronuzun yöneticisi başlatabilir.</div>
          ) : (
            <form className="kart" method="post" action="/api/abonelik/baslat">
              <div className="izgara">
                {(Object.keys(PLANLAR) as (keyof typeof PLANLAR)[]).map((p) => (
                  <label key={p} className="kart" style={{ cursor: "pointer", margin: 0, fontWeight: 400 }}>
                    <input type="radio" name="plan" value={p} defaultChecked={p === "yillik"} style={{ width: "auto", marginRight: 8 }} />
                    <strong>{PLANLAR[p].ad}</strong>
                    <div className="fiyat">{tl(PLANLAR[p].fiyat)}<span className="soluk" style={{ fontSize: 15, fontWeight: 400 }}> / {p === "aylik" ? "ay" : "yıl"}</span></div>
                    <div className="soluk">{PLANLAR[p].aciklama}</div>
                    <ul className="sade"><li>Sınırsız dosya analizi</li><li>Büro içinde çok kullanıcı</li><li>Karar arama</li></ul>
                  </label>
                ))}
              </div>
              <h3 style={{ marginTop: 20 }}>Fatura bilgileri</h3>
              <div className="izgara" style={{ gap: 12 }}>
                <div><label htmlFor="ad">Ad</label><input id="ad" name="ad" required /></div>
                <div><label htmlFor="soyad">Soyad</label><input id="soyad" name="soyad" required /></div>
                <div><label htmlFor="tckn">T.C. kimlik no</label><input id="tckn" name="tckn" required pattern="\d{11}" inputMode="numeric" /></div>
                <div><label htmlFor="telefon">Cep telefonu</label><input id="telefon" name="telefon" required placeholder="+905xxxxxxxxx" /></div>
                <div><label htmlFor="sehir">Şehir</label><input id="sehir" name="sehir" required /></div>
              </div>
              <label htmlFor="adres">Fatura adresi</label>
              <textarea id="adres" name="adres" rows={2} required />
              <button>Ödemeye geç</button>
            </form>
          )}
        </>
      )}
    </>
  );
}
