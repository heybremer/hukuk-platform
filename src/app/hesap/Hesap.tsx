"use client";

import { useState } from "react";
import { Yazdir } from "@/components/Yenile";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const formuller = {
  "Basit faiz": {
    alan: ["Anapara (TL)", "Yıllık faiz (%)", "Gün sayısı"],
    formul: "Anapara × yıllık oran / 100 × gün / 365",
    hesap: (a: number, b: number, c: number) => (a * b * c) / 36500,
  },
  "Fazla çalışma": {
    alan: ["Brüt saat ücreti (TL)", "Zam oranı (%)", "Çalışılan ek saat"],
    formul: "Saat ücreti × (1 + zam / 100) × ek saat",
    hesap: (a: number, b: number, c: number) => a * (1 + b / 100) * c,
  },
  "İzin ücreti": {
    alan: ["Brüt günlük ücret (TL)", "Kullanılmayan gün"],
    formul: "Günlük ücret × kullanılmayan gün",
    hesap: (a: number, b: number) => a * b,
  },
  "İhbar tazminatı": {
    alan: ["Giydirilmiş günlük brüt ücret (TL)", "İhbar süresi (hafta)"],
    formul: "Günlük ücret × hafta × 7",
    hesap: (a: number, b: number) => a * b * 7,
  },
  "Kira artışı": {
    alan: ["Mevcut kira (TL)", "Uygulanacak artış (%)"],
    formul: "Mevcut kira × (1 + oran / 100)",
    hesap: (a: number, b: number) => a * (1 + b / 100),
  },
};
export function Hesap() {
  const [tur, sec] = useState<keyof typeof formuller>("Basit faiz");
  const [tutar, sonuc] = useState<number>();
  const f = formuller[tur];
  return (
    <div className="iki">
      <form
        className="kart"
        onChange={() => sonuc(undefined)}
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          sonuc(f.hesap(Number(d.get("0")), Number(d.get("1")), Number(d.get("2"))));
        }}
      >
        <label>
          Hesaplama türü
          <select
            value={tur}
            onChange={(e) => {
              sec(e.target.value as keyof typeof formuller);
              sonuc(undefined);
            }}
          >
            {Object.keys(formuller).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {f.alan.map((a, i) => (
          <label key={a}>
            {a}
            <input name={String(i)} required type="number" min="0" max="1000000000000" step="0.01" />
          </label>
        ))}
        <button className="yazdirma-gizle">Hesapla</button>
      </form>
      <div className="kart">
        <h2>{tur}</h2>
        <p>{f.formul}</p>
        {tutar !== undefined && <output className="fiyat">{para.format(tutar)}</output>}
        <p className="soluk">
          Tek dönem için brüt tutar hesaplanır. Vergi, kesinti, yasal sınır ve dönem içi oran değişikliklerini
          ayrıca değerlendirin.
        </p>
        {tutar !== undefined && <Yazdir />}
      </div>
    </div>
  );
}
