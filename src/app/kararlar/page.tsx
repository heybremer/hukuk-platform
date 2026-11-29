import { girisGerekli } from "@/lib/auth";
import { kararAra } from "@/lib/kb";

export default async function Kararlar({ searchParams }: { searchParams: Promise<{ q?: string; alan?: string }> }) {
  await girisGerekli();
  const { q = "", alan } = await searchParams;
  const a = alan === "is" || alan === "ceza" ? alan : null;
  const sonuclar = await kararAra(q, a);
  return (
    <>
      <h1>Karar arama</h1>
      <p className="soluk">İş hukuku ve ceza hukuku alanındaki sonuçlanmış kararlar.</p>
      <form className="kart" method="get">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
          <div style={{ flex: "3 1 260px" }}>
            <label htmlFor="q">Arama</label>
            <input id="q" name="q" defaultValue={q} placeholder='ör. fazla mesai tanık veya "hak düşürücü süre"' />
          </div>
          <div style={{ flex: "1 1 140px" }}>
            <label htmlFor="alan">Alan</label>
            <select id="alan" name="alan" defaultValue={a ?? ""}>
              <option value="">Tümü</option>
              <option value="is">İş hukuku</option>
              <option value="ceza">Ceza hukuku</option>
            </select>
          </div>
          <button style={{ marginTop: 0 }}>Ara</button>
        </div>
      </form>
      {sonuclar.length === 0 && <p className="soluk">Sonuç bulunamadı.</p>}
      {sonuclar.map((k) => (
        <details key={k.id} className="kart">
          <summary style={{ cursor: "pointer" }}>
            <strong>{k.konu}</strong>
            {k.ornek_veri && <span className="rozet orta" style={{ marginLeft: 6 }}>Örnek veri</span>}
            <div className="soluk" style={{ fontSize: 14 }}>
              {k.mahkeme} · E. {k.esas_no} · K. {k.karar_no} · {k.karar_tarihi} · {k.sonuc}
            </div>
          </summary>
          <p><strong>Özet:</strong> {k.ozet}</p>
          <p style={{ whiteSpace: "pre-wrap" }}>{k.tam_metin}</p>
          <p className="soluk">Mevzuat: {k.ilgili_mevzuat.join(", ")}</p>
        </details>
      ))}
    </>
  );
}
