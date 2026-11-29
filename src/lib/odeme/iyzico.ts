import "server-only";
import Iyzipay from "iyzipay";
import type { FaturaBilgisi } from "./index";
import type { PlanKodu } from "./planlar";

function istemci() {
  const apiKey = process.env.IYZICO_API_KEY;
  const secretKey = process.env.IYZICO_SECRET_KEY;
  if (!apiKey || !secretKey) throw new Error("IYZICO_API_KEY ve IYZICO_SECRET_KEY tanımlı olmalı");
  return new Iyzipay({ apiKey, secretKey, uri: process.env.IYZICO_BASE_URL || "https://sandbox-api.iyzipay.com" });
}

function planRef(plan: PlanKodu) {
  const ref = plan === "aylik" ? process.env.IYZICO_PLAN_AYLIK : process.env.IYZICO_PLAN_YILLIK;
  if (!ref) throw new Error(`iyzico fiyat planı referansı tanımlı değil (${plan})`);
  return ref;
}

type IyziYanit = { status: string; errorMessage?: string; token?: string; checkoutFormContent?: string; data?: Record<string, unknown> };

function cagir(fn: (cb: (err: unknown, res: IyziYanit) => void) => void): Promise<IyziYanit> {
  return new Promise((resolve, reject) => fn((err, res) => (err ? reject(err) : resolve(res))));
}

export async function iyzicoBaslat(p: {
  abonelikId: string;
  eposta: string;
  plan: PlanKodu;
  fatura: FaturaBilgisi;
}): Promise<{ html: string; token: string }> {
  const iyz = istemci();
  const adres = {
    contactName: `${p.fatura.ad} ${p.fatura.soyad}`,
    city: p.fatura.sehir,
    country: "Turkey",
    address: p.fatura.adres,
  };
  const yanit = await cagir((cb) =>
    iyz.subscriptionCheckoutForm.initialize(
      {
        locale: Iyzipay.LOCALE.TR,
        conversationId: p.abonelikId,
        callbackUrl: `${process.env.APP_URL}/api/odeme/iyzico/donus`,
        pricingPlanReferenceCode: planRef(p.plan),
        subscriptionInitialStatus: Iyzipay.SUBSCRIPTION_INITIAL_STATUS.ACTIVE,
        customer: {
          name: p.fatura.ad,
          surname: p.fatura.soyad,
          identityNumber: p.fatura.tckn,
          email: p.eposta,
          gsmNumber: p.fatura.telefon,
          billingAddress: adres,
          shippingAddress: adres,
        },
      },
      cb,
    ),
  );
  if (yanit.status !== "success" || !yanit.checkoutFormContent || !yanit.token) {
    throw new Error(`iyzico ödeme formu başlatılamadı: ${yanit.errorMessage ?? "bilinmeyen hata"}`);
  }
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ödeme</title></head>
<body style="font-family:system-ui;max-width:640px;margin:40px auto;padding:0 16px">
<h2>Abonelik ödemesi</h2><div id="iyzipay-checkout-form" class="responsive"></div>${yanit.checkoutFormContent}</body></html>`;
  return { html, token: yanit.token };
}

export async function iyzicoSonucAl(token: string): Promise<{ basarili: boolean; referans?: string }> {
  const iyz = istemci();
  const yanit = await cagir((cb) => iyz.subscriptionCheckoutForm.retrieve({ checkoutFormToken: token }, cb));
  const data = yanit.data ?? {};
  const durum = String(data.subscriptionStatus ?? "");
  return {
    basarili: yanit.status === "success" && durum === "ACTIVE",
    referans: typeof data.referenceCode === "string" ? data.referenceCode : undefined,
  };
}
