"use client";

import { useActionState, startTransition } from "react";
import { useFormStatus } from "react-dom";
import type { FormDurumu } from "@/app/actions";

export function Gonder({ children, bekle }: { children: React.ReactNode; bekle?: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? bekle ?? "Lütfen bekleyin..." : children}</button>;
}

export function DurumluForm({
  action,
  children,
  encType,
}: {
  action: (s: FormDurumu, fd: FormData) => Promise<FormDurumu>;
  children: React.ReactNode;
  encType?: string;
}) {
  const [durum, formAction] = useActionState(action, undefined);
  return (
    // onSubmit ile gönderiyoruz: React'in eylem sonrası formu sıfırlamasını engeller,
    // böylece hata durumunda avukatın girdiği bilgiler kaybolmaz.
    <form
      action={formAction}
      encType={encType}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      {durum?.hata && <div className="hata">{durum.hata}</div>}
      {durum?.basari && <div className="basari">{durum.basari}</div>}
      {children}
    </form>
  );
}
