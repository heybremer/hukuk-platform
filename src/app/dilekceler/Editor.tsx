"use client";

import { useState } from "react";
import { DurumluForm, Gonder } from "@/components/Formlar";
import { Kopyala, Yazdir } from "@/components/Yenile";
import { taslakEkle } from "../ofis-actions";

const turler = [
  "Dava",
  "Cevap",
  "Savunma",
  "İtiraz",
  "İstinaf",
  "Temyiz",
  "Bilirkişi raporuna itiraz",
  "Tahliye talebi",
];
function sablon(tur: string) {
  return (
    "[...] MAHKEMESİNE\n\nDOSYA NO   [...]\nTARAF   [...]\nVEKİLİ   [...]\n\nKONU   " +
    tur +
    "\n\nAÇIKLAMALAR\n1. [...]\n\nDELİLLER\n[...]\n\nHUKUKİ NEDENLER\n[...]\n\nSONUÇ VE İSTEM\n[...]\n\nTarih ve imza"
  );
}
export function Editor({
  dosyalar,
  dava,
  baslik,
  metin,
  atif,
}: {
  dosyalar: { id: string; baslik: string }[];
  dava: string;
  baslik: string;
  metin: string;
  atif: string;
}) {
  const [icerik, yaz] = useState(metin || sablon(turler[0]) + atif);
  const [ad, adVer] = useState(baslik || "Dava dilekçesi");
  const [hata, hataVer] = useState(false);
  async function indir() {
    try {
      const { Document, Paragraph, Packer } = await import("docx");
      const doc = new Document({
        sections: [{ children: icerik.split("\n").map((text) => new Paragraph(text)) }],
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await Packer.toBlob(doc));
      a.download = ad + ".docx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch {
      hataVer(true);
    }
  }
  return (
    <section className="kart">
      <div className="yazdirma-gizle">
        <DurumluForm action={taslakEkle}>
          <label>
            Şablon ekle
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) yaz(icerik + "\n\n" + sablon(e.target.value));
              }}
            >
              <option value="">Metnin sonuna ekle</option>
              {turler.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Başlık
            <input name="baslik" required value={ad} onChange={(e) => adVer(e.target.value)} />
          </label>
          <label>
            Dosya
            <select name="dava" defaultValue={dava}>
              <option value="">Bağımsız dilekçe</option>
              {dosyalar.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.baslik}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dilekçe metni
            <textarea
              className="taslak"
              name="metin"
              required
              rows={16}
              value={icerik}
              onChange={(e) => yaz(e.target.value)}
            />
          </label>
          <Gonder>Sürümü kaydet</Gonder>
        </DurumluForm>
        <div className="eylemler">
          <button className="ikincil" onClick={indir}>
            Word indir
          </button>
          <Kopyala metin={icerik} />
          <Yazdir />
        </div>
        {hata && <p role="alert">Word dosyası hazırlanamadı.</p>}
      </div>
      <div className="baski taslak">{icerik}</div>
    </section>
  );
}
