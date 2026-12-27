import { PendaftaranRow } from "@/types/pendaftaran";

export function terbilang(n: number): string {
  if (!n || isNaN(n) || n === 0) return "Nol";
  const bil = [
    "",
    "Satu",
    "Dua",
    "Tiga",
    "Empat",
    "Lima",
    "Enam",
    "Tujuh",
    "Delapan",
    "Sembilan",
    "Sepuluh",
    "Sebelas",
  ];
  if (n < 12) return bil[n];
  if (n < 20) return `${terbilang(n - 10)} Belas`;
  if (n < 100)
    return `${terbilang(Math.floor(n / 10))} Puluh${n % 10 > 0 ? " " + terbilang(n % 10) : ""}`;
  if (n < 200) return `Seratus${n % 100 > 0 ? " " + terbilang(n % 100) : ""}`;
  if (n < 1000)
    return `${terbilang(Math.floor(n / 100))} Ratus${n % 100 > 0 ? " " + terbilang(n % 100) : ""}`;
  if (n < 2000)
    return `Seribu${n % 1000 > 0 ? " " + terbilang(n % 1000) : ""}`;
  if (n < 1000000)
    return `${terbilang(Math.floor(n / 1000))} Ribu${n % 1000 > 0 ? " " + terbilang(n % 1000) : ""}`;
  if (n < 1000000000)
    return `${terbilang(Math.floor(n / 1000000))} Juta${n % 1000000 > 0 ? " " + terbilang(n % 1000000) : ""}`;
  return `${terbilang(Math.floor(n / 1000000000))} Milyar${n % 1000000000 > 0 ? " " + terbilang(n % 1000000000) : ""}`;
}

export function formatRupiahInput(val: string): string {
  const clean = val.replace(/[^0-9]/g, "");
  if (!clean) return "";
  return parseInt(clean, 10).toLocaleString("id-ID");
}

export function formatTanggalIndo(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatTanggalLengkap(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function getPihakPertama(row: PendaftaranRow): string {
  const raw = row.data_raw || {};
  if (row.layanan === "HIBAH") return raw.pemberi_nama || "-";
  if (row.layanan === "JUALBELI") return raw.penjual_nama || "-";
  if (row.layanan === "AHLIWARIS") return raw.almarhum_nama || "-";
  return "-";
}

export function getPihakKedua(row: PendaftaranRow): string {
  const raw = row.data_raw || {};
  if (row.layanan === "HIBAH") return raw.penerima_nama || row.nama || "-";
  if (row.layanan === "JUALBELI") return raw.pembeli_nama || row.nama || "-";
  if (row.layanan === "AHLIWARIS") return raw.pasangan_nama || row.nama || "-";
  return row.nama || "-";
}

export function isDataLengkap(row: PendaftaranRow): boolean {
  const raw = row.data_raw || {};
  const hasNomor = Boolean(raw._nomorSuratTercetak && raw._nomorSuratTercetak.trim() !== "");
  const hasTanah = Boolean(raw.jenis_tanah && raw.luas_tanah && raw.dusun);
  const hasPihak = getPihakPertama(row) !== "-";
  return hasNomor && hasTanah && hasPihak;
}

export function generateRegId(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `REG-${num}`;
}

export function formatTanggalSurat(dateStr?: string): string {
  if (!dateStr) return "-";
  const trimmed = dateStr.trim();
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) {
    const d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return trimmed;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function hitungUmur(dateStr?: string): string {
  if (!dateStr) return "-";
  const birth = new Date(dateStr);
  if (isNaN(birth.getTime())) return "-";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? `${age} Tahun` : "-";
}

export function formatBatas(val?: string): string {
  if (!val || !val.trim()) return "-";
  const s = val.trim();
  if (/^berbatasan/i.test(s)) return s;
  return `Berbatasan dengan ${s}`;
}
