export type LayananType = "HIBAH" | "JUALBELI" | "AHLIWARIS";

export type StatusBerkas =
  | "PENDING"
  | "DIPROSES"
  | "SELESAI"
  | "DITOLAK"
  | "TMS"
  | "SUDAH_DIUKUR"
  | "DIKIRIM_KE_PERTANAHAN";

export interface DataRaw {
  nama_lengkap?: string;
  nik?: string;
  alamat?: string;
  no_hp?: string;
  _nomorSuratTercetak?: string;
  _tglCetakSurat?: string;

  // Hibah
  pemberi_nama?: string;
  pemberi_tempat_lahir?: string;
  pemberi_tanggal_lahir?: string;
  pemberi_pekerjaan?: string;
  pemberi_alamat?: string;
  penerima_nama?: string;
  penerima_tempat_lahir?: string;
  penerima_tanggal_lahir?: string;
  penerima_pekerjaan?: string;
  penerima_alamat?: string;

  // Jual Beli
  status_bayar?: string;
  penjual_nama?: string;
  penjual_tempat_lahir?: string;
  penjual_tanggal_lahir?: string;
  penjual_pekerjaan?: string;
  penjual_alamat?: string;
  pembeli_nama?: string;
  pembeli_tempat_lahir?: string;
  pembeli_tanggal_lahir?: string;
  pembeli_pekerjaan?: string;
  pembeli_alamat?: string;
  harga_pembelian?: string;
  harga_terbilang?: string;

  // Ahli Waris
  almarhum_nama?: string;
  pasangan_nama?: string;
  jumlah_anak?: string;
  jumlah_anak_terbilang?: string;

  // Tanah & Batas & Saksi
  jenis_tanah?: string;
  luas_tanah?: string;
  alamat_tanah?: string;
  dusun?: string;
  tahun_pemberian?: string;
  batas_utara?: string;
  batas_timur?: string;
  batas_selatan?: string;
  batas_barat?: string;
  saksi1_nama?: string;
  saksi2_nama?: string;

  // Anak dinamis (anak_1_nama, dst.)
  [key: string]: string | undefined;
}

export interface PendaftaranRow {
  id: string;
  created_at: string;
  layanan: LayananType;
  nama: string;
  hp: string;
  pembayaran: string;
  data_raw: DataRaw;
  status_berkas: StatusBerkas;
  catatan_admin: string;
  last_updated: string;
}

export interface UploadRow {
  id: number;
  id_registrasi: string;
  jenis_upload: string;
  file_name: string;
  file_url: string;
  file_id: string;
  storage_path: string;
  created_at: string;
}

export interface LogAktivitasRow {
  id: number;
  timestamp: string;
  aksi: string;
  id_registrasi: string;
  detail: string;
  admin: string;
}

export interface KeuanganPtslRow {
  id_transaksi: string;
  tanggal: string;
  jenis: string;
  id_pemohon: string;
  nominal: number;
  keterangan: string;
  url_bukti: string;
  modified_at?: string | null;
}

export interface DashboardStats {
  total: number;
  todayNew: number;
  sudahCetak: number;
  byStatus: Record<StatusBerkas, number>;
  byType: Record<LayananType, number>;
  byDusun: { dusun: string; count: number; color: string }[];
  byJenisTanah: Record<string, number>;
}

export const DUSUN_LIST = [
  "Kanang",
  "Kanang Bendungan",
  "Kanang Pulao",
  "Biru",
  "Eran Batu",
  "Pamu'tu",
  "Rappoang",
  "Lumalan",
  "Saleko",
  "Passembarang",
  "Baruga",
  "Tallang Bulawan",
  "Penaniang",
  "Tosalama",
] as const;

export const JENIS_TANAH_LIST = ["Pekarangan", "Kebun", "Sawah"] as const;

export const STATUS_CONFIG: Record<
  StatusBerkas,
  { label: string; emoji: string; badgeClass: string; color: string }
> = {
  PENDING: {
    label: "Pending",
    emoji: "⏳",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    color: "#f59e0b",
  },
  DIPROSES: {
    label: "Diproses",
    emoji: "🔄",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
    color: "#3b82f6",
  },
  SELESAI: {
    label: "Selesai",
    emoji: "✅",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    color: "#10b981",
  },
  DITOLAK: {
    label: "Ditolak",
    emoji: "❌",
    badgeClass: "bg-red-100 text-red-800 border-red-200",
    color: "#ef4444",
  },
  TMS: {
    label: "TMS",
    emoji: "🚫",
    badgeClass: "bg-slate-200 text-slate-700 border-slate-300",
    color: "#64748b",
  },
  SUDAH_DIUKUR: {
    label: "Sudah Diukur",
    emoji: "📏",
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    color: "#8b5cf6",
  },
  DIKIRIM_KE_PERTANAHAN: {
    label: "Berkas dikirim ke Pertanahan",
    emoji: "📤",
    badgeClass: "bg-cyan-100 text-cyan-800 border-cyan-200",
    color: "#06b6d4",
  },
};

export const LAYANAN_CONFIG: Record<
  LayananType,
  { label: string; emoji: string; badgeClass: string; color: string }
> = {
  HIBAH: {
    label: "Hibah",
    emoji: "🎁",
    badgeClass: "bg-pink-100 text-pink-800",
    color: "#e11d48",
  },
  JUALBELI: {
    label: "Jual Beli",
    emoji: "🤝",
    badgeClass: "bg-orange-100 text-orange-800",
    color: "#ea580c",
  },
  AHLIWARIS: {
    label: "Ahli Waris",
    emoji: "👨‍👩‍👧",
    badgeClass: "bg-amber-100 text-amber-800",
    color: "#f59e0b",
  },
};
