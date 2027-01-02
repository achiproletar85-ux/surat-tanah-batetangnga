-- Migrasi: Tambah status 'DIKIRIM_KE_PERTANAHAN' pada constraint CHECK tabel pendaftaran
-- Jalankan di Supabase Dashboard -> SQL Editor jika tabel pendaftaran sudah dibuat sebelumnya.

ALTER TABLE public.pendaftaran
  DROP CONSTRAINT IF EXISTS pendaftaran_status_berkas_check;

ALTER TABLE public.pendaftaran
  ADD CONSTRAINT pendaftaran_status_berkas_check
  CHECK (
    status_berkas IN (
      'PENDING',
      'DIPROSES',
      'SELESAI',
      'DITOLAK',
      'TMS',
      'SUDAH_DIUKUR',
      'DIKIRIM_KE_PERTANAHAN'
    )
  );
