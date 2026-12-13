-- Hukuk platformu veritabanı şeması (PostgreSQL 14+)
-- Tekrar çalıştırılabilir: tüm nesneler IF NOT EXISTS ile oluşturulur.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- array_to_string IMMUTABLE değildir; arama sütununda kullanmak için sarmalayıcı
CREATE OR REPLACE FUNCTION dizi_metin(text[]) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT array_to_string($1, ' ') $$;

-- Büro (hesap). Bir büroda birden çok avukat olabilir; abonelik büroya bağlıdır.
CREATE TABLE IF NOT EXISTS buro (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad            text NOT NULL,
  olusturma     timestamptz NOT NULL DEFAULT now()
);

-- Deneme hakkı büro düzeyinde sayılır; dava silinse de kullanılan hak geri gelmez.
ALTER TABLE buro ADD COLUMN IF NOT EXISTS deneme_kullanilan integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS kullanici (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id       uuid NOT NULL REFERENCES buro(id) ON DELETE CASCADE,
  ad_soyad      text NOT NULL,
  eposta        text NOT NULL UNIQUE,
  sifre_hash    text NOT NULL,
  baro_sicil    text,
  rol           text NOT NULL DEFAULT 'avukat' CHECK (rol IN ('yonetici', 'avukat')),
  olusturma     timestamptz NOT NULL DEFAULT now()
);

-- Abonelik talepleri. Ödeme yalnızca havale/EFT ile alınır: avukat plan seçer, kendisine
-- IBAN ve benzersiz ödeme kodu gösterilir; platform yöneticisi ödemeyi hesapta görünce onaylar.
CREATE TABLE IF NOT EXISTS abonelik (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id          uuid NOT NULL REFERENCES buro(id) ON DELETE CASCADE,
  talep_eden_id    uuid REFERENCES kullanici(id) ON DELETE SET NULL,
  plan             text NOT NULL,
  tutar            integer NOT NULL,          -- TL, KDV dahil
  odeme_kodu       text NOT NULL UNIQUE,      -- havale açıklamasına yazılacak kod
  durum            text NOT NULL CHECK (durum IN ('bekliyor', 'aktif', 'reddedildi')),
  fatura           jsonb NOT NULL,            -- unvan, vergi/TC no, vergi dairesi, adres
  donem_baslangic  timestamptz,
  donem_sonu       timestamptz,
  onaylayan        text,                      -- onaylayan/reddeden yöneticinin e-postası
  karar_tarihi     timestamptz,
  aciklama         text,                      -- red nedeni veya yönetici notu
  olusturma        timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE abonelik ADD COLUMN IF NOT EXISTS analiz_kullanilan integer NOT NULL DEFAULT 0;
ALTER TABLE abonelik DROP CONSTRAINT IF EXISTS abonelik_plan_check;
ALTER TABLE abonelik ADD CONSTRAINT abonelik_plan_check CHECK (
  plan IN ('aylik','yillik','bireysel_aylik','bireysel_yillik','profesyonel_aylik','profesyonel_yillik','buro_aylik','buro_yillik')
);
CREATE INDEX IF NOT EXISTS abonelik_buro_idx ON abonelik (buro_id, olusturma DESC);
CREATE INDEX IF NOT EXISTS abonelik_durum_idx ON abonelik (durum, olusturma);

-- Bilgi tabanı: sonuçlanmış mahkeme kararları
CREATE TABLE IF NOT EXISTS karar (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kaynak          text NOT NULL,              -- 'ornek' | 'yargitay' | 'uyap' | ...
  kaynak_id       text NOT NULL,              -- kaynaktaki benzersiz kimlik
  mahkeme         text NOT NULL,              -- ör. 'Yargıtay 9. Hukuk Dairesi'
  esas_no         text,
  karar_no        text,
  karar_tarihi    date,
  alan            text NOT NULL CHECK (alan IN ('is', 'ceza')),
  konu            text NOT NULL,
  ozet            text NOT NULL,
  tam_metin       text NOT NULL,
  anahtar_kelimeler text[] NOT NULL DEFAULT '{}',
  ilgili_mevzuat  text[] NOT NULL DEFAULT '{}',
  sonuc           text,                       -- ör. 'Bozma', 'Onama'
  ornek_veri      boolean NOT NULL DEFAULT false,
  arama           tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('turkish', coalesce(konu, '')), 'A') ||
    setweight(to_tsvector('turkish', dizi_metin(anahtar_kelimeler)), 'A') ||
    setweight(to_tsvector('turkish', coalesce(ozet, '')), 'B') ||
    setweight(to_tsvector('turkish', dizi_metin(ilgili_mevzuat)), 'B') ||
    setweight(to_tsvector('turkish', coalesce(tam_metin, '')), 'C')
  ) STORED,
  ice_aktarma     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kaynak, kaynak_id)
);
CREATE INDEX IF NOT EXISTS karar_arama_idx ON karar USING gin (arama);
CREATE INDEX IF NOT EXISTS karar_alan_idx ON karar (alan);

-- Avukatın yüklediği dava dosyaları
CREATE TABLE IF NOT EXISTS dava (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id         uuid NOT NULL REFERENCES buro(id) ON DELETE CASCADE,
  kullanici_id    uuid NOT NULL REFERENCES kullanici(id) ON DELETE CASCADE,
  baslik          text NOT NULL,
  dosya_adi       text NOT NULL,
  metin           text NOT NULL,
  taraf           text NOT NULL DEFAULT 'belirtilmedi',  -- müvekkilin tarafı
  durum           text NOT NULL DEFAULT 'yuklendi' CHECK (durum IN ('yuklendi', 'analiz_ediliyor', 'tamamlandi', 'hata')),
  hata            text,
  olusturma       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dava_buro_idx ON dava (buro_id, olusturma DESC);

CREATE TABLE IF NOT EXISTS analiz (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dava_id         uuid NOT NULL REFERENCES dava(id) ON DELETE CASCADE,
  sonuc           jsonb NOT NULL,
  model           text NOT NULL,
  kullanilan_kararlar uuid[] NOT NULL DEFAULT '{}',
  giris_token     integer,
  cikis_token     integer,
  olusturma       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS analiz_dava_idx ON analiz (dava_id, olusturma DESC);

-- Araştırma kaynakları. Onay, kaynağı kontrol eden veri sorumlusuna aittir.
ALTER TABLE karar ADD COLUMN IF NOT EXISTS kaynak_url text;
ALTER TABLE karar ADD COLUMN IF NOT EXISTS dogrulandi boolean NOT NULL DEFAULT false;
ALTER TABLE karar DROP CONSTRAINT IF EXISTS karar_alan_check;
CREATE INDEX IF NOT EXISTS karar_tarih_idx ON karar (karar_tarihi DESC, id);
CREATE INDEX IF NOT EXISTS karar_esas_idx ON karar (esas_no, karar_no);

CREATE TABLE IF NOT EXISTS kanun (
  no text PRIMARY KEY,
  ad text NOT NULL,
  kisaltma text NOT NULL DEFAULT '',
  kaynak text NOT NULL
);

-- Kabul metni ile belli tarihlerde yürürlükte olan sürümler ayrı tutulur.
CREATE TABLE IF NOT EXISTS madde (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kanun_no text NOT NULL REFERENCES kanun(no),
  no text NOT NULL,
  baslik text NOT NULL,
  metin text NOT NULL,
  kaynak text NOT NULL,
  kabul boolean NOT NULL,
  tarih date NOT NULL,
  bitis date,
  kontrol date NOT NULL DEFAULT CURRENT_DATE,
  CHECK (bitis IS NULL OR bitis > tarih),
  UNIQUE (kanun_no,no,kabul,tarih)
);
CREATE INDEX IF NOT EXISTS madde_arama_idx ON madde USING gin(to_tsvector('turkish',baslik || ' ' || metin));

CREATE TABLE IF NOT EXISTS favori (
  kullanici_id uuid REFERENCES kullanici ON DELETE CASCADE,
  tur text CHECK (tur IN ('karar','madde','kanun')),
  hedef text NOT NULL,
  baslik text NOT NULL,
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kullanici_id,tur,hedef)
);

CREATE TABLE IF NOT EXISTS muvekkil (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id uuid NOT NULL REFERENCES buro ON DELETE CASCADE,
  ad text NOT NULL,
  iletisim text NOT NULL,
  notlar text NOT NULL,
  UNIQUE(buro_id,id)
);
ALTER TABLE dava ADD COLUMN IF NOT EXISTS muvekkil_id uuid REFERENCES muvekkil ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS muvekkil_buro_idx ON muvekkil(buro_id,ad);

CREATE TABLE IF NOT EXISTS ajanda (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id uuid NOT NULL REFERENCES buro ON DELETE CASCADE,
  dava_id uuid REFERENCES dava ON DELETE SET NULL,
  tur text NOT NULL CHECK (tur IN ('Duruşma','Süre','Görev','Görüşme')),
  baslik text NOT NULL,
  zaman timestamptz NOT NULL,
  tamam boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS ajanda_buro_idx ON ajanda(buro_id,tamam,zaman);

CREATE TABLE IF NOT EXISTS taslak (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id uuid NOT NULL REFERENCES buro ON DELETE CASCADE,
  dava_id uuid REFERENCES dava ON DELETE CASCADE,
  baslik text NOT NULL,
  metin text NOT NULL,
  tarih timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS taslak_buro_idx ON taslak(buro_id,tarih DESC);

CREATE TABLE IF NOT EXISTS soru (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kullanici_id uuid NOT NULL REFERENCES kullanici ON DELETE CASCADE,
  dava_id uuid REFERENCES dava ON DELETE CASCADE,
  soru text NOT NULL,
  cevap text NOT NULL,
  kaynaklar jsonb NOT NULL,
  tarih timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS soru_kullanici_idx ON soru(kullanici_id,tarih DESC);

INSERT INTO kanun(no,kisaltma,ad,kaynak) VALUES
  ('5237','TCK','Türk Ceza Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5237.pdf'),
  ('5271','CMK','Ceza Muhakemesi Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5271.pdf'),
  ('5275','CGTİHK','Ceza ve Güvenlik Tedbirlerinin İnfazı Hakkında Kanun','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5275.pdf'),
  ('4857','İK','İş Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.4857.pdf'),
  ('2709','AY','Türkiye Cumhuriyeti Anayasası','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.2709.pdf'),
  ('5326','KabK','Kabahatler Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5326.pdf'),
  ('5395','ÇKK','Çocuk Koruma Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5395.pdf'),
  ('3713','TMK','Terörle Mücadele Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.3713.pdf'),
  ('4721','TMK','Türk Medeni Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.4721.pdf'),
  ('6098','TBK','Türk Borçlar Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6098.pdf'),
  ('6100','HMK','Hukuk Muhakemeleri Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6100.pdf'),
  ('6102','TTK','Türk Ticaret Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6102.pdf'),
  ('7036','İMK','İş Mahkemeleri Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.7036.pdf'),
  ('5510','SSGSSK','Sosyal Sigortalar ve Genel Sağlık Sigortası Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5510.pdf'),
  ('6331','İSGK','İş Sağlığı ve Güvenliği Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6331.pdf'),
  ('2004','İİK','İcra ve İflas Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.3.2004.pdf'),
  ('2577','İYUK','İdari Yargılama Usulü Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.2577.pdf'),
  ('6502','TKHK','Tüketicinin Korunması Hakkında Kanun','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6502.pdf'),
  ('6698','KVKK','Kişisel Verilerin Korunması Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6698.pdf'),
  ('1136','AvK','Avukatlık Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.1136.pdf'),
  ('7201','TK','Tebligat Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.3.7201.pdf'),
  ('6325','HUAK','Hukuk Uyuşmazlıklarında Arabuluculuk Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6325.pdf'),
  ('6284','','Ailenin Korunması ve Kadına Karşı Şiddetin Önlenmesine Dair Kanun','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6284.pdf'),
  ('2918','KTK','Karayolları Trafik Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.2918.pdf'),
  ('213','VUK','Vergi Usul Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.4.213.pdf'),
  ('193','GVK','Gelir Vergisi Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.4.193.pdf'),
  ('3194','','İmar Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.3194.pdf'),
  ('634','KMK','Kat Mülkiyeti Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.pdf'),
  ('5846','FSEK','Fikir ve Sanat Eserleri Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.3.5846.pdf'),
  ('6769','SMK','Sınai Mülkiyet Kanunu','https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6769.pdf')
ON CONFLICT (no) DO NOTHING;

ALTER TABLE ajanda ADD COLUMN IF NOT EXISTS sorumlu uuid REFERENCES kullanici ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS hareket (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id uuid NOT NULL REFERENCES buro ON DELETE CASCADE,
  muvekkil_id uuid,
  tur text NOT NULL CHECK(tur IN ('Tahsilat','Gider','Alacak')),
  kurus bigint NOT NULL CHECK(kurus>0),
  aciklama text NOT NULL,
  tarih date NOT NULL,
  FOREIGN KEY (buro_id,muvekkil_id) REFERENCES muvekkil(buro_id,id)
);
CREATE INDEX IF NOT EXISTS hareket_buro_idx ON hareket(buro_id,tarih DESC);
