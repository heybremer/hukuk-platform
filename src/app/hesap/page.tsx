import { girisGerekli } from "@/lib/auth";
import { Hesap } from "./Hesap";

export default async function Sayfa() {
  await girisGerekli();
  return (
    <>
      <h1>Hesaplamalar</h1>
      <p className="soluk">Hesaplama için dosyanıza ve döneme uygun verileri girin.</p>
      <Hesap />
    </>
  );
}
