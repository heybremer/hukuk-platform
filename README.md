# Dava Asistanı

Türk avukatları için dava dosyası analiz platformu. Avukat dava dosyasını (PDF, Word veya metin) yükler; sistem dosyayı bir avukat gibi okur, iş hukuku ve ceza hukuku açısından riskleri ve karşı tarafın açıklarını listeler, süre ve usul kontrollerini yapar ve bilgi tabanındaki sonuçlanmış mahkeme kararlarına dayanan bir savunma taslağı hazırlar.

## Özellikler

- **Dosya yükleme:** PDF, DOCX, TXT, UDF (content.xml), PNG ve JPEG. En fazla 12 belge, toplam 20 MB. PDF başına en fazla 10 taranmış sayfa için Türkçe OCR yerel çalışır. UDF imzası doğrulanmaz.
- **Analiz (Claude API, `claude-sonnet-4-6`):** özet, olay çizelgesi, önem derecesine göre riskler ve açıklar, süre/usul kontrolü, eksik belgeler, düzenlenebilir savunma taslağı ve doğrulanması gereken noktalar. Model yalnızca bilgi tabanından verilen kararlara atıf yapabilir; karar numarası uydurması istemde yasaklanmıştır.
- **Bilgi tabanı:** PostgreSQL tam metin araması (Türkçe sözlük). Kararlar ekranında avukatlar serbest metinle arama yapabilir.
- **Hesaplar:** büro bazlı çok kullanıcılı yapı. Kayıt olan kişi büro yöneticisidir ve büroya avukat ekleyebilir; dosyalar ve abonelik büro içinde paylaşılır.
- **Abonelik:** aylık ve yıllık plan, ücretsiz deneme hakkı (varsayılan 3 analiz). Ödeme yalnızca havale/EFT ile alınır; platform yöneticisi gelen ödemeyi onaylar.

## Kurulum

Gerekenler: Node.js 22.9+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env          # değerleri doldurun
createdb hukuk                # veya mevcut bir veritabanı
npm run db:migrate            # şemayı uygular
npm run db:seed               # 14 örnek kararı yükler
npm run mevzuat:import -- --tbmm  # dört kanunun TBMM kabul metinleri
npm run dev                   # http://localhost:3000
```

`ANTHROPIC_API_KEY` boşsa uygulama **demo analiz** modunda çalışır: arayüz uçtan uca denenebilir ama çıktı gerçek bir hukuki değerlendirme değildir ve ekranda bu açıkça yazar.

## Mevzuat, kararlar ve Claude

Şema 30 kanun için bir katalog kurar. 5237, 5271, 4857 ve 5275 sayılı kanunların TBMM kabul metinlerini arşive yüklemek için yukarıdaki içe aktarma komutunu çalıştırın. Ağ erişimi kapalı sistemlerde aynı komutun sonuna yerel dizini ekleyin. Dosya adları met5237, met5271, met4857 ve met5275 olmalıdır.

Yürürlük kaydı eklemek için denetlenen sürümü `npm run mevzuat:import -- surum.json` ile yükleyin. JSON alanları scripts/mevzuat.ts içindeki Surum şemasındadır. Tarihler ISO biçimindedir. Başlangıç (tarih) dahil, bitiş (bitis) hariç tutulur. kontrol alanı, sürümün doğrulandığı son gündür. Bir maddenin yürürlüğü değişirken önce mevcut sürümü bitiş tarihiyle yeniden yükleyin. TBMM kabul metinleri tarihli sorgulardan ve Claude girdisinden ayrı tutulur.

Karar arşivine yalnızca yeniden yayımlama ve anonimleştirme kontrolleri tamamlanan belgeleri alın. Gerçek kararların görünmesi için aktarımda `dogrulandi: true`, `ornek_veri: false` ve HTTPS `kaynak_url` gerekir. Bu işaretin doğruluğunu içe aktaran kişi kontrol eder. Önceden yüklenmiş kayıtlar da kontrol sonrası aynı kaynak kimliğiyle yeniden aktarılmalıdır.

Asistan seçilen dosyanın ilk 65.000 karakterini, doğrulanmış kararları ve kontrol tarihi uygun mevzuatı kullanır. Alıntıların kaynak içinde birebir bulunması kontrol edilir. Hukuki yorum kullanıcı incelemesine tabidir. Dosya analizi ve soru yanıtları için sunucuda ANTHROPIC_API_KEY kullanılır. Metinde telefon, IBAN, 11 haneli sayı ve e-posta desenleri maskelenir. Ad, adres ve serbest metindeki diğer kişisel veriler için yüklemeden önce inceleme gerekir. Dosya metni veritabanında saklanır.

## Bilgi tabanına gerçek karar yükleme

Örnek kararlar (`db/seed/ornek-kararlar.json`) **gerçek mahkeme kararı değildir**; her biri "ÖRNEK VERİ" olarak işaretlidir ve arayüzde rozetle gösterilir. Gerçek kaynağa bağlanmak için kaynağın çıktısını `src/lib/karar-sema.ts` içindeki biçime dönüştürüp içe aktarın:

```bash
npm run kararlar:import -- kararlar.jsonl   # .json (dizi) veya .jsonl
```

Aynı `kaynak` + `kaynak_id` ile tekrar yüklenen karar güncellenir, böylece içe aktarma düzenli aralıklarla tekrar çalıştırılabilir. Örnek veriyi kaldırmak için: `DELETE FROM karar WHERE ornek_veri;`

## Havale/EFT ile ödeme

1. `.env` içinde `BANKA_ALICI`, `BANKA_ADI`, `BANKA_IBAN` ve ödemeleri onaylayacak kişilerin e-postalarını `PLATFORM_YONETICILERI` (virgülle) olarak girin. Bu kişilerin de uygulamada hesabı olmalıdır.
2. Büro yöneticisi Abonelik sayfasında plan ve fatura bilgilerini seçer; ekranda IBAN, tutar ve `DA-XXXXXX` biçiminde benzersiz bir ödeme kodu görünür.
3. Havale açıklamasındaki kodu banka hesabınızda gördüğünüzde **Ödemeler** (`/yonetim`) ekranından onaylayın. Abonelik hemen başlar. Uymayan bir ödemeyi nedenini yazarak reddedebilirsiniz; büro bunu Abonelik sayfasında görür.
4. Otomatik yenileme yoktur. Büro süre bitmeden yeni talep oluşturabilir; onaylanınca yeni dönem mevcut dönemin sonuna eklenir.

Fiyatlandırma sayfası ve havale formu aynı paket tanımlarını kullanır (`src/lib/odeme/planlar.ts`). Aylık Bireysel 990 TL (20 hak), Profesyonel 1.990 TL (50 hak), Büro 3.990 TL (120 hak) olarak yapılandırılmıştır. KDV dahildir. Yıllık ödemede 10 aylık ücretle 12 aylık hak dönem başında tanımlanır. Her başarılı dosya analizi ve asistan yanıtı büro havuzundan bir hak düşürür. Önceden oluşturulan aylık ve yıllık aboneliklerin sınırsız erişimi sürer. Yeni sürümden önce `npm run db:migrate` çalıştırın.

## Testler

```bash
npm test          # metin çıkarma, alan tahmini, karar eşleme
npm run typecheck
```

## İlk sürümün bilinen sınırları

- Analiz, istekten sonra aynı Node sürecinde arka planda çalışır (`after()`); tek sunuculu kurulum içindir. Ölçeklenince bir iş kuyruğuna (ör. pg-boss) taşınmalı. Vercel gibi sunucusuz ortamlarda uzun analizler zaman aşımına uğrayabilir.
- Havale onayı ve süre bitimi için e-posta bildirimi henüz yok; büro durumu Abonelik sayfasında görür.
- Fatura kesimi (e-Arşiv/e-Fatura) otomatik değil; fatura bilgileri Ödemeler ekranında listelenir.
- Şifre sıfırlama, e-posta doğrulama ve KVKK aydınlatma metni henüz yok.
- Yüklenen dosyanın kendisi saklanmaz, yalnızca çıkarılan metin veritabanında tutulur.

Bu yazılımın ürettiği çıktılar avukata yardımcı çalışma taslaklarıdır; hukuki görüş yerine geçmez.

## Demo olarak yayınlama (Render, ücretsiz)

Depodaki `render.yaml` ücretsiz bir web servisi ve ücretsiz PostgreSQL tanımlar. Render'da GitHub ile giriş yapıp **New > Blueprint** ile bu depoyu seçmek yeterlidir; şema ve örnek kararlar açılışta otomatik yüklenir. Kurulumda `PLATFORM_YONETICILERI` (havale onaylayacak e-posta) sorulur; `ANTHROPIC_API_KEY` boş bırakılırsa demo analiz modu çalışır. Ücretsiz planda servis 15 dakika boşta kalınca uyur (ilk açılış ~1 dakika sürer) ve ücretsiz veritabanı 30 gün sonra silinir.
