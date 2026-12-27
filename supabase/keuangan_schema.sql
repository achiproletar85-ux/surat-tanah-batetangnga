-- =====================================================================
-- SKEMA TABEL KEUANGAN PTSL - SUPABASE
-- Jalankan di Supabase SQL Editor untuk membuat tabel keuangan_ptsl
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.keuangan_ptsl (
    id_transaksi TEXT PRIMARY KEY,
    tanggal TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    jenis TEXT NOT NULL,
    id_pemohon TEXT DEFAULT '',
    nominal BIGINT NOT NULL DEFAULT 0,
    keterangan TEXT DEFAULT '',
    url_bukti TEXT DEFAULT '-',
    modified_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_keuangan_tanggal ON public.keuangan_ptsl (tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_keuangan_pemohon ON public.keuangan_ptsl (id_pemohon);
CREATE INDEX IF NOT EXISTS idx_keuangan_jenis ON public.keuangan_ptsl (jenis);

ALTER TABLE public.keuangan_ptsl ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Akses publik keuangan_ptsl" ON public.keuangan_ptsl;
CREATE POLICY "Akses publik keuangan_ptsl" ON public.keuangan_ptsl
    FOR ALL USING (true) WITH CHECK (true);
