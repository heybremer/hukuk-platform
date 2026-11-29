# Dava Asistanı

Türk avukatları için dava dosyası analiz platformu. Avukat dava dosyasını (PDF, Word veya metin) yükler; sistem dosyayı bir avukat gibi okur, iş hukuku ve ceza hukuku açısından riskleri ve karşı tarafın açıklarını listeler, süre ve usul kontrollerini yapar ve bilgi tabanındaki sonuçlanmış mahkeme kararlarına dayanan bir savunma taslağı hazırlar.

## Özellikler

- **Dosya yükleme:** PDF, Word (.docx) ve .txt, en fazla 20 MB. Taranmış (resim) PDF'ler için OCR henüz yok.
- **Analiz (Claude API, `claude-opus-5-5`):** özet, olay çizelgesi, önem derecesine göre riskler ve açıklar, süre/usul kontrolü, eksik belgeler, düzenlenebilir savunma taslağı ve doğrulanması gereken noktalar. Model yalnızca bilgi tabanından verilen kararlara atıf yapabilir; karar numarası uydurması istemde yasaklanmıştır.
- **Bilgi tabanı:** PostgreSQL tam metin araması (Türkçe sözlük). Kararlar ekranında avukatlar serbest metinle arama yapabilir.
- **Hesaplar:** büro bazlı çok kullanıcılı yapı. Kayıt olan kişi büro yöneticisidir ve büroya avukat ekleyebilir; dosyalar ve abonelik büro içinde paylaşılır.
- **Abonelik:** aylık ve yıllık plan, ücretsiz deneme hakkı (varsayılan 3 analiz). Ödeme sağlayıcısı olarak iyzico abonelik ödeme formu, geliştirme için `demo` sağlayıcı.

## Kurulum

Gerekenler: Node.js 20+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env          # değerleri doldurun
createdb hukuk                # veya mevcut bir veritabanı
npm run db:migrate            # şemayı uygular
npm run db:seed               # 14 örnek kararı yükler
npm run dev                   # http://localhost:3000
```

`ANTHROPIC_API_KEY` boşsa uygulama **demo analiz** modunda çalışır: arayüz uçtan uca denenebilir ama çıktı gerçek bir hukuki değerlendirme değildir ve ekranda bu açıkça yazar.

## Bilgi tabanına gerçek karar yükleme

Örnek kararlar (`db/seed/ornek-kararlar.json`) **gerçek mahkeme kararı değildir**; her biri "ÖRNEK VERİ" olarak işaretlidir ve arayüzde rozetle gösterilir. Gerçek kaynağa bağlanmak için kaynağın çıktısını `src/lib/karar-sema.ts` içindeki biçime dönüştürüp içe aktarın:

```bash
npm run kararlar:import -- kararlar.jsonl   # .json (dizi) veya .jsonl
```

Aynı `kaynak` + `kaynak_id` ile tekrar yüklenen karar güncellenir, böylece içe aktarma düzenli aralıklarla tekrar çalıştırılabilir. Örnek veriyi kaldırmak için: `DELETE FROM karar WHERE ornek_veri;`

## iyzico ile ödeme

1. iyzico panelinde Abonelik ürününü açın, bir ürün ve iki fiyat planı (aylık, yıllık) oluşturun.
2. `.env` içinde `PAYMENT_PROVIDER=iyzico`, `IYZICO_API_KEY`, `IYZICO_SECRET_KEY`, `IYZICO_PLAN_AYLIK`, `IYZICO_PLAN_YILLIK` ve `APP_URL` değerlerini girin. Test için `IYZICO_BASE_URL=https://sandbox-api.iyzipay.com`.
3. Ödeme formu dönüşü `APP_URL/api/odeme/iyzico/donus` adresine gelir.

Fiyatlar (`src/lib/odeme/planlar.ts`) yer tutucudur: aylık 1.490 TL, yıllık 14.900 TL.

## Testler

```bash
npm test          # metin çıkarma, alan tahmini, karar eşleme
npm run typecheck
```

## İlk sürümün bilinen sınırları

- Analiz, istekten sonra aynı Node sürecinde arka planda çalışır (`after()`); tek sunuculu kurulum içindir. Ölçeklenince bir iş kuyruğuna (ör. pg-boss) taşınmalı. Vercel gibi sunucusuz ortamlarda uzun analizler zaman aşımına uğrayabilir.
- iyzico tarafında abonelik iptali ve yenileme bildirimleri (webhook) henüz bağlı değil; iptal yalnızca yerel kayıtta işaretlenir.
- Şifre sıfırlama, e-posta doğrulama ve KVKK aydınlatma metni henüz yok.
- Yüklenen dosyanın kendisi saklanmaz, yalnızca çıkarılan metin veritabanında tutulur.

Bu yazılımın ürettiği çıktılar avukata yardımcı çalışma taslaklarıdır; hukuki görüş yerine geçmez.
