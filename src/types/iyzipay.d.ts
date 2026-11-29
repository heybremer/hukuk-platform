declare module "iyzipay" {
  type Cb = (err: unknown, res: any) => void;
  class Iyzipay {
    constructor(opts: { apiKey: string; secretKey: string; uri: string });
    subscriptionCheckoutForm: {
      initialize(req: Record<string, unknown>, cb: Cb): void;
      retrieve(req: { checkoutFormToken: string }, cb: Cb): void;
    };
    static LOCALE: { TR: string; EN: string };
    static SUBSCRIPTION_INITIAL_STATUS: { ACTIVE: string; PENDING: string };
  }
  export default Iyzipay;
}
