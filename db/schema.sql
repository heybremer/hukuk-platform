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

CREATE TABLE IF NOT EXISTS abonelik (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buro_id          uuid NOT NULL REFERENCES buro(id) ON DELETE CASCADE,
  plan             text NOT NULL CHECK (plan IN ('aylik', 'yillik')),
  durum            text NOT NULL CHECK (durum IN ('bekliyor', 'aktif', 'iptal', 'sona_erdi', 'odeme_hatasi')),
  saglayici        text NOT NULL,             -- 'demo' | 'iyzico'
  saglayici_ref    text,                      -- sağlayıcıdaki abonelik referansı
  donem_sonu       timestamptz,
  olusturma        timestamptz NOT NULL DEFAULT now(),
  guncelleme       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS abonelik_buro_idx ON abonelik (buro_id, olusturma DESC);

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
