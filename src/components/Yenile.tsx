"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Analiz sürerken sayfayı birkaç saniyede bir yeniler. */
export function Yenile({ saniye = 5 }: { saniye?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), saniye * 1000);
    return () => clearInterval(t);
  }, [router, saniye]);
  return null;
}

export function Yazdir() {
  return <button className="ikincil yazdirma-gizle" onClick={() => window.print()}>Yazdır / PDF</button>;
}

export function Kopyala({ metin }: { metin: string }) {
  return (
    <button className="ikincil yazdirma-gizle" onClick={() => navigator.clipboard.writeText(metin)}>
      Taslağı kopyala
    </button>
  );
}
