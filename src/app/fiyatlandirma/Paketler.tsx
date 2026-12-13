"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, UserRound, BriefcaseBusiness, Landmark } from "lucide-react";
import { PAKETLER, paketler, planBilgisi, planKodu, tl, type Donem } from "@/lib/odeme/planlar";

const ikonlar = { bireysel: UserRound, profesyonel: BriefcaseBusiness, buro: Landmark };

export function Paketler({ oturum }: { oturum: boolean }) {
  const [donem, sec] = useState<Donem>("aylik");
  const yillik = donem === "yillik";
  return (
    <>
      <div className="sureSecimi" role="group" aria-label="Ödeme dönemi">
        <button aria-pressed={!yillik} onClick={() => sec("aylik")}>
          Aylık
        </button>
        <button aria-pressed={yillik} onClick={() => sec("yillik")}>
          Yıllık <span>2 ay ücretsiz</span>
        </button>
      </div>
      <div className="planlar" aria-live="polite">
        {paketler.map((paket) => {
          const { ad, fiyat, hedef } = PAKETLER[paket];
          const kod = planKodu(paket, donem);
          const plan = planBilgisi(kod);
          const Ikon = ikonlar[paket];
          return (
            <article className={paket === "profesyonel" ? "onerilen" : ""} key={paket}>
              <h2>
                <Ikon size={22} strokeWidth={1.6} aria-hidden />
                {ad}
              </h2>
              <p>{hedef}</p>
              <div className="tutar">
                <strong>{tl(plan.fiyat)}</strong> / {yillik ? "yıl" : "ay"}
              </div>
              {yillik && <small>Yılda {tl(fiyat * 12 - plan.fiyat)} tasarruf</small>}
              <ul>
                <li>
                  <Check />
                  <strong>
                    {yillik ? "Yılda" : "Ayda"} {plan.hak?.toLocaleString("tr-TR")} analiz
                  </strong>
                </li>
                <li>
                  <Check />
                  Tüm büro araçları
                </li>
                <li>
                  <Check />
                  Ekip üyeleri dahil
                </li>
              </ul>
              <Link href={(oturum ? "/abonelik" : "/kayit") + "?plan=" + kod} aria-label={ad + " planını seç"}>
                Planı seç <ArrowRight size={17} />
              </Link>
            </article>
          );
        })}
      </div>
    </>
  );
}
