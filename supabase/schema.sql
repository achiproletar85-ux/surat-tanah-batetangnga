-- =====================================================================
-- SKEMA DATABASE SUPABASE - LAYANAN SERTIFIKAT DESA BATETANGNGA
-- Migrasi dari Google Sheets (TANAH_FINAL.xlsx) ke PostgreSQL (Supabase)
-- =====================================================================

-- 1. Tabel Utama: pendaftaran (dari sheet Database_Pendaftaran)
CREATE TABLE IF NOT EXISTS public.pendaftaran (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    layanan TEXT NOT NULL CHECK (layanan IN ('HIBAH', 'JUALBELI', 'AHLIWARIS')),
    nama TEXT NOT NULL,
    hp TEXT DEFAULT '',
    pembayaran TEXT DEFAULT 'LUNAS',
    data_raw JSONB NOT NULL DEFAULT '{}'::jsonb,
    status_berkas TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status_berkas IN ('PENDING', 'DIPROSES', 'SELESAI', 'DITOLAK', 'TMS', 'SUDAH_DIUKUR', 'DIKIRIM_KE_PERTANAHAN')),
    catatan_admin TEXT DEFAULT '',
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks untuk pencarian & filter cepat
CREATE INDEX IF NOT EXISTS idx_pendaftaran_layanan ON public.pendaftaran (layanan);
CREATE INDEX IF NOT EXISTS idx_pendaftaran_status ON public.pendaftaran (status_berkas);
CREATE INDEX IF NOT EXISTS idx_pendaftaran_nama ON public.pendaftaran (nama);
CREATE INDEX IF NOT EXISTS idx_pendaftaran_created_at ON public.pendaftaran (created_at DESC);

-- 2. Tabel Upload Dokumen: uploads (dari sheet Uploads)
CREATE TABLE IF NOT EXISTS public.uploads (
    id BIGSERIAL PRIMARY KEY,
    id_registrasi TEXT NOT NULL REFERENCES public.pendaftaran(id) ON DELETE CASCADE,
    jenis_upload TEXT NOT NULL DEFAULT 'DOKUMEN',
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_id TEXT DEFAULT '',
    storage_path TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploads_regid ON public.uploads (id_registrasi);

-- 3. Tabel Log Aktivitas: log_aktivitas (dari sheet Log_Aktivitas)
CREATE TABLE IF NOT EXISTS public.log_aktivitas (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    aksi TEXT NOT NULL,
    id_registrasi TEXT DEFAULT '',
    detail TEXT DEFAULT '',
    admin TEXT DEFAULT 'ADMIN'
);

CREATE INDEX IF NOT EXISTS idx_log_timestamp ON public.log_aktivitas (timestamp DESC);

-- 4. Trigger otomatis update last_updated
CREATE OR REPLACE FUNCTION public.set_last_updated()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_updated = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_pendaftaran_last_updated ON public.pendaftaran;
CREATE TRIGGER trg_pendaftaran_last_updated
    BEFORE UPDATE ON public.pendaftaran
    FOR EACH ROW
    EXECUTE FUNCTION public.set_last_updated();

-- 5. Row Level Security (RLS)
-- Catatan: Kebijakan di bawah mengizinkan akses penuh untuk aplikasi admin.
-- Jika Anda menambahkan Supabase Auth nanti, ubah `USING (true)` menjadi `USING (auth.role() = 'authenticated')`.
ALTER TABLE public.pendaftaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_aktivitas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Akses publik pendaftaran" ON public.pendaftaran;
CREATE POLICY "Akses publik pendaftaran" ON public.pendaftaran
    FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Akses publik uploads" ON public.uploads;
CREATE POLICY "Akses publik uploads" ON public.uploads
    FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Akses publik log_aktivitas" ON public.log_aktivitas;
CREATE POLICY "Akses publik log_aktivitas" ON public.log_aktivitas
    FOR ALL USING (true) WITH CHECK (true);

-- 6. Storage Bucket untuk Dokumen PDF Baru (pengganti Google Drive)
INSERT INTO storage.buckets (id, name, public)
VALUES ('dokumen-sertifikat', 'dokumen-sertifikat', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public Read dokumen-sertifikat" ON storage.objects;
CREATE POLICY "Public Read dokumen-sertifikat" ON storage.objects
    FOR SELECT USING (bucket_id = 'dokumen-sertifikat');

DROP POLICY IF EXISTS "Public Insert dokumen-sertifikat" ON storage.objects;
CREATE POLICY "Public Insert dokumen-sertifikat" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'dokumen-sertifikat');

DROP POLICY IF EXISTS "Public Delete dokumen-sertifikat" ON storage.objects;
CREATE POLICY "Public Delete dokumen-sertifikat" ON storage.objects
    FOR DELETE USING (bucket_id = 'dokumen-sertifikat');
