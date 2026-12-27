# Sistem Admin Layanan Sertifikat Desa Batetangnga (Supabase + Vercel)

Aplikasi ini adalah hasil migrasi penuh dari Google Apps Script + Google Sheets (`TANAH_FINAL.xlsx`) ke **Next.js (App Router) + Supabase (PostgreSQL & Storage) + Vercel**.

## Struktur Database (Sesuai `TANAH_FINAL.xlsx`)
- `pendaftaran` (dari sheet `Database_Pendaftaran` — 827 data)
- `uploads` (dari sheet `Uploads` — arsip URL Google Drive lama & file baru di Supabase Storage)
- `log_aktivitas` (dari sheet `Log_Aktivitas` — 5.813 log aktivitas)
- Storage Bucket `dokumen-sertifikat` (pengganti Google Drive untuk upload dokumen baru)

## Langkah Setup & Migrasi

### 1. Siapkan Project Supabase
1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di dashboard Supabase, lalu jalankan isi file `supabase/schema.sql`.
3. Buka **Project Settings → API**, salin **Project URL** dan **anon public key**.

### 2. Konfigurasi Environment Lokal
Salin `.env.example` menjadi `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 3. Impor Data dari `TANAH_FINAL.xlsx` ke Supabase
Jalankan perintah berikut di terminal (pastikan `.env.local` sudah diisi):
```bash
node scripts/import-to-supabase.mjs "path/ke/TANAH_FINAL.xlsx"
```
*(Alternatif: Anda juga dapat menggunakan file `supabase/seed.sql` yang sudah digenerate).*

### 4. Jalankan Secara Lokal
```bash
npm run dev
```
Buka `http://localhost:3000`.

### 5. Deploy ke Vercel
1. Push folder proyek ini ke GitHub / GitLab / Bitbucket.
2. Buka [Vercel](https://vercel.com), klik **Add New → Project**, lalu pilih repository Anda.
3. Pada bagian **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Klik **Deploy**.
