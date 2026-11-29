import { z } from "zod";

/**
 * Bilgi tabanına aktarılacak bir kararın biçimi.
 * Gerçek kaynaklar (Yargıtay karar arama, UYAP emsal, ticari veri sağlayıcılar)
 * bu biçime dönüştürülerek `npm run kararlar:import <dosya>` ile yüklenir.
 */
export const KararGirdi = z.object({
  kaynak: z.string().min(1),
  kaynak_id: z.string().min(1),
  mahkeme: z.string().min(1),
  esas_no: z.string().optional().nullable(),
  karar_no: z.string().optional().nullable(),
  karar_tarihi: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-AA-GG biçiminde olmalı")
    .optional()
    .nullable(),
  alan: z.enum(["is", "ceza"]),
  konu: z.string().min(1),
  ozet: z.string().min(1),
  tam_metin: z.string().min(1),
  anahtar_kelimeler: z.array(z.string()).default([]),
  ilgili_mevzuat: z.array(z.string()).default([]),
  sonuc: z.string().optional().nullable(),
  ornek_veri: z.boolean().default(false),
});
export type KararGirdi = z.infer<typeof KararGirdi>;
