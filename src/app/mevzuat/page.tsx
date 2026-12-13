import { girisGerekli } from "@/lib/auth";
import { Mevzuat, type Arama } from "@/components/Mevzuat";

export default async function Sayfa({ searchParams }: { searchParams: Promise<Arama> }) {
  const k = await girisGerekli();
  return <Mevzuat p={await searchParams} kullanici={k.id} />;
}
