import { girisGerekli } from "@/lib/auth";
import { Mevzuat, type Arama } from "@/components/Mevzuat";
import { notFound } from "next/navigation";

export default async function Sayfa({
  searchParams,
  params,
}: {
  searchParams: Promise<Arama>;
  params: Promise<{ no: string }>;
}) {
  const k = await girisGerekli();
  const { no } = await params;
  if (!/^\d{1,6}$/.test(no)) notFound();
  return <Mevzuat p={await searchParams} no={no} kullanici={k.id} />;
}
