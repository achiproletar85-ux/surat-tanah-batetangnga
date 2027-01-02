import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import { generateRegId } from "./utils";
import {
  DashboardStats,
  DataRaw,
  KeuanganPtslRow,
  LayananType,
  LogAktivitasRow,
  PendaftaranRow,
  StatusBerkas,
  UploadRow,
} from "@/types/pendaftaran";

const DUSUN_COLORS = [
  "#4f46e5",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#f97316",
  "#14b8a6",
  "#6366f1",
  "#84cc16",
  "#eab308",
  "#d946ef",
  "#0ea5e9",
];

export interface FetchFilter {
  search?: string;
  type?: string;
  status?: string;
  dusun?: string;
  jenisTanah?: string;
}

export async function fetchAdminData(filters: FetchFilter = {}): Promise<PendaftaranRow[]> {
  if (!isSupabaseConfigured()) return [];
  const sb = getSupabaseClient();

  const pageSize = 1000;
  let from = 0;
  let allRows: PendaftaranRow[] = [];

  while (true) {
    let query = sb
      .from("pendaftaran")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1);

    if (filters.type && filters.type !== "all") {
      query = query.eq("layanan", filters.type.toUpperCase());
    }
    if (filters.status && filters.status !== "all") {
      query = query.eq("status_berkas", filters.status.toUpperCase());
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const batch = (data || []) as PendaftaranRow[];
    if (batch.length === 0) break;
    allRows = allRows.concat(batch);
    from += batch.length;
  }

  let rows = allRows;

  if (filters.dusun && filters.dusun !== "all") {
    rows = rows.filter((r) => (r.data_raw?.dusun || "") === filters.dusun);
  }
  if (filters.jenisTanah && filters.jenisTanah !== "all") {
    rows = rows.filter((r) => (r.data_raw?.jenis_tanah || "") === filters.jenisTanah);
  }
  if (filters.search && filters.search.trim() !== "") {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter((r) => {
      const raw = r.data_raw || {};
      return (
        r.id.toLowerCase().includes(q) ||
        r.nama.toLowerCase().includes(q) ||
        (r.hp || "").toLowerCase().includes(q) ||
        (raw._nomorSuratTercetak || "").toLowerCase().includes(q) ||
        (raw.nik || "").toLowerCase().includes(q) ||
        (raw.alamat_tanah || "").toLowerCase().includes(q) ||
        (raw.dusun || "").toLowerCase().includes(q) ||
        (raw.pemberi_nama || "").toLowerCase().includes(q) ||
        (raw.penjual_nama || "").toLowerCase().includes(q) ||
        (raw.almarhum_nama || "").toLowerCase().includes(q)
      );
    });
  }

  return rows;
}

export async function getStatistics(
  prefetchedRows?: PendaftaranRow[]
): Promise<DashboardStats> {
  const empty: DashboardStats = {
    total: 0,
    todayNew: 0,
    sudahCetak: 0,
    byStatus: {
      PENDING: 0,
      DIPROSES: 0,
      SELESAI: 0,
      DITOLAK: 0,
      TMS: 0,
      SUDAH_DIUKUR: 0,
      DIKIRIM_KE_PERTANAHAN: 0,
    },
    byType: { HIBAH: 0, JUALBELI: 0, AHLIWARIS: 0 },
    byDusun: [],
    byJenisTanah: {},
  };

  if (!isSupabaseConfigured()) return empty;
  const rows = prefetchedRows ?? (await fetchAdminData({}));

  const todayStr = new Date().toISOString().slice(0, 10);
  const dusunMap: Record<string, number> = {};

  for (const r of rows) {
    empty.total++;
    if (r.created_at && r.created_at.slice(0, 10) === todayStr) {
      empty.todayNew++;
    }
    if (empty.byStatus[r.status_berkas] !== undefined) {
      empty.byStatus[r.status_berkas]++;
    }
    if (empty.byType[r.layanan] !== undefined) {
      empty.byType[r.layanan]++;
    }
    if (r.data_raw?._nomorSuratTercetak?.trim()) {
      empty.sudahCetak++;
    }
    const dusun = r.data_raw?.dusun?.trim() || "Tidak Diketahui";
    dusunMap[dusun] = (dusunMap[dusun] || 0) + 1;

    const jt = r.data_raw?.jenis_tanah?.trim() || "Tidak Diketahui";
    empty.byJenisTanah[jt] = (empty.byJenisTanah[jt] || 0) + 1;
  }

  empty.byDusun = Object.entries(dusunMap)
    .sort((a, b) => b[1] - a[1])
    .map(([dusun, count], idx) => ({
      dusun,
      count,
      color: DUSUN_COLORS[idx % DUSUN_COLORS.length],
    }));

  return empty;
}

export async function getDetailData(id: string): Promise<PendaftaranRow | null> {
  if (!isSupabaseConfigured()) return null;
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from("pendaftaran")
    .select("*")
    .eq("id", id)
    .single();
  if (error) return null;
  return data as PendaftaranRow;
}

export async function logAktivitas(
  aksi: string,
  idRegistrasi: string,
  detail: string,
  admin = "ADMIN"
) {
  if (!isSupabaseConfigured()) return;
  const sb = getSupabaseClient();
  await sb.from("log_aktivitas").insert({
    aksi,
    id_registrasi: idRegistrasi,
    detail,
    admin,
  });
}

export async function saveDataToServer(payload: {
  layanan: LayananType;
  data: DataRaw;
}): Promise<PendaftaranRow> {
  const sb = getSupabaseClient();
  const id = generateRegId();
  const nama =
    payload.data.nama_lengkap ||
    payload.data.almarhum_nama ||
    "Tanpa Nama";
  const hp = payload.data.no_hp || "";
  const pembayaran = payload.data.status_bayar || "LUNAS";

  const { data, error } = await sb
    .from("pendaftaran")
    .insert({
      id,
      layanan: payload.layanan,
      nama,
      hp,
      pembayaran,
      data_raw: payload.data,
      status_berkas: "PENDING",
      catatan_admin: "",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  await logAktivitas("PENDAFTARAN BARU", id, `Layanan: ${payload.layanan}`);
  return data as PendaftaranRow;
}

export async function updateAllData(
  id: string,
  payload: {
    layanan?: LayananType;
    nama: string;
    hp: string;
    status: StatusBerkas;
    catatan: string;
    rawData: DataRaw;
  }
): Promise<PendaftaranRow> {
  const sb = getSupabaseClient();
  const updateBody: Record<string, unknown> = {
    nama: payload.nama,
    hp: payload.hp,
    pembayaran: payload.rawData.status_bayar || "LUNAS",
    status_berkas: payload.status,
    catatan_admin: payload.catatan,
    data_raw: payload.rawData,
  };
  if (payload.layanan) {
    updateBody.layanan = payload.layanan;
  }

  const { data, error } = await sb
    .from("pendaftaran")
    .update(updateBody)
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);

  await logAktivitas(
    payload.layanan ? "UBAH LAYANAN / EDIT DATA" : "EDIT DATA",
    id,
    `${payload.layanan ? `Layanan: ${payload.layanan} • ` : ""}Status: ${payload.status}`
  );
  return data as PendaftaranRow;
}

export async function updateStatus(
  id: string,
  status: StatusBerkas,
  catatan: string
): Promise<void> {
  const sb = getSupabaseClient();
  const cleanId = id.trim();
  const { data, error } = await sb
    .from("pendaftaran")
    .update({
      status_berkas: status,
      catatan_admin: catatan,
    })
    .eq("id", cleanId)
    .select("id");

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error(`Data pendaftaran dengan ID "${cleanId}" tidak ditemukan`);
  }
  await logAktivitas("UPDATE STATUS", cleanId, `Status diubah ke ${status}`);
}

export async function deleteData(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from("pendaftaran").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await logAktivitas("HAPUS DATA", id, "Data pendaftaran dihapus");
}

export async function cariPemohonByNama(keyword: string): Promise<PendaftaranRow[]> {
  if (!isSupabaseConfigured() || keyword.trim().length < 2) return [];
  const sb = getSupabaseClient();
  const q = keyword.trim();
  const { data, error } = await sb
    .from("pendaftaran")
    .select("*")
    .or(`nama.ilike.%${q}%,id.ilike.%${q}%`)
    .order("created_at", { ascending: false })
    .limit(15);

  if (error) return [];
  return (data || []) as PendaftaranRow[];
}

export async function uploadMultipleFiles(
  files: { file: File; jenisUpload: string }[],
  regId: string
): Promise<UploadRow[]> {
  const sb = getSupabaseClient();
  const uploaded: UploadRow[] = [];

  for (const item of files) {
    // 1. Coba upload ke Google Drive terlebih dahulu (jika kredensial Drive sudah dikonfigurasi)
    try {
      const fd = new FormData();
      fd.append("file", item.file);
      fd.append("regId", regId);
      fd.append("jenisUpload", item.jenisUpload);

      const res = await fetch("/api/upload-drive", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (json?.success && json?.row) {
        uploaded.push(json.row as UploadRow);
        continue;
      }
      if (res.ok && !json?.needsConfig && json?.message) {
        throw new Error(json.message);
      }
    } catch (driveErr) {
      if (
        driveErr instanceof Error &&
        !driveErr.message.includes("needsConfig")
      ) {
        console.warn("Fallback ke Supabase Storage:", driveErr.message);
      }
    }

    // 2. Fallback otomatis ke Supabase Storage jika Google Drive belum diset
    const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${regId}/${Date.now()}_${safeName}`;

    const { error: uploadErr } = await sb.storage
      .from("dokumen-sertifikat")
      .upload(storagePath, item.file, { upsert: true });

    if (uploadErr) {
      throw new Error(`Gagal upload ${item.file.name}: ${uploadErr.message}`);
    }

    const { data: pub } = sb.storage
      .from("dokumen-sertifikat")
      .getPublicUrl(storagePath);

    const { data: row, error: dbErr } = await sb
      .from("uploads")
      .insert({
        id_registrasi: regId,
        jenis_upload: item.jenisUpload,
        file_name: item.file.name,
        file_url: pub.publicUrl,
        file_id: storagePath,
        storage_path: storagePath,
      })
      .select()
      .single();

    if (dbErr) throw new Error(dbErr.message);
    uploaded.push(row as UploadRow);
  }

  if (uploaded.length > 0) {
    await logAktivitas("UPLOAD FILE", regId, `${uploaded.length} file diupload`);
  }

  return uploaded;
}

export async function getFilesByRegId(regId: string): Promise<UploadRow[]> {
  if (!isSupabaseConfigured()) return [];
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from("uploads")
    .select("*")
    .eq("id_registrasi", regId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data || []) as UploadRow[];
}

export async function getAllUploadedFiles(regIdFilter = ""): Promise<UploadRow[]> {
  if (!isSupabaseConfigured()) return [];
  const sb = getSupabaseClient();
  const pageSize = 1000;
  let from = 0;
  let allRows: UploadRow[] = [];

  while (true) {
    let query = sb
      .from("uploads")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1);

    if (regIdFilter.trim()) {
      query = query.ilike("id_registrasi", `%${regIdFilter.trim()}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const batch = (data || []) as UploadRow[];
    if (batch.length === 0) break;
    allRows = allRows.concat(batch);
    from += batch.length;
  }

  return allRows;
}

export async function deleteUploadedFile(
  uploadId: number,
  storagePath: string,
  regId: string
): Promise<void> {
  const sb = getSupabaseClient();
  if (storagePath) {
    await sb.storage.from("dokumen-sertifikat").remove([storagePath]);
  }
  const { error } = await sb.from("uploads").delete().eq("id", uploadId);
  if (error) throw new Error(error.message);
  await logAktivitas("HAPUS FILE", regId, `File ID ${uploadId} dihapus`);
}

export async function getRecentLogs(limit = 30): Promise<LogAktivitasRow[]> {
  if (!isSupabaseConfigured()) return [];
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from("log_aktivitas")
    .select("*")
    .order("timestamp", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data || []) as LogAktivitasRow[];
}

/* ==================== KEUANGAN PTSL ==================== */
export async function fetchKeuanganPtsl(): Promise<{
  rows: KeuanganPtslRow[];
  tableMissing: boolean;
}> {
  if (!isSupabaseConfigured()) return { rows: [], tableMissing: false };
  const sb = getSupabaseClient();
  const pageSize = 1000;
  let from = 0;
  let allRows: KeuanganPtslRow[] = [];

  while (true) {
    const { data, error } = await sb
      .from("keuangan_ptsl")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("id_transaksi", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      if (
        error.message.includes("does not exist") ||
        error.message.includes("keuangan_ptsl")
      ) {
        return { rows: [], tableMissing: true };
      }
      throw new Error(error.message);
    }

    const batch = (data || []) as KeuanganPtslRow[];
    if (batch.length === 0) break;
    allRows = allRows.concat(batch);
    from += batch.length;
  }

  return { rows: allRows, tableMissing: false };
}

export async function uploadBuktiKeuangan(file: File, trxId: string): Promise<string> {
  // 1. Prioritaskan Google Drive agar tidak membebani egress Storage Supabase
  try {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("regId", trxId);
    fd.append("jenisUpload", "BUKTI_KEUANGAN");
    fd.append("skipDbInsert", "true");

    const res = await fetch("/api/upload-drive", {
      method: "POST",
      body: fd,
    });
    const json = await res.json();
    if (json?.success && json?.fileUrl) {
      return String(json.fileUrl);
    }
  } catch {
    // fallback ke Supabase Storage di bawah
  }

  // 2. Fallback ke Supabase Storage jika Google Drive belum diset/gagal
  const sb = getSupabaseClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `keuangan/${trxId}_${safeName}`;
  const { error } = await sb.storage
    .from("dokumen-sertifikat")
    .upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);
  const { data } = sb.storage.from("dokumen-sertifikat").getPublicUrl(path);
  return data.publicUrl;
}

export async function saveTransaksiKeuangan(payload: {
  jenis: string;
  id_pemohon: string;
  nominal: number;
  keterangan: string;
  buktiFile?: File | null;
}): Promise<KeuanganPtslRow> {
  const sb = getSupabaseClient();
  const idTrx = `TRX-${Date.now()}`;
  let urlBukti = "-";
  if (payload.buktiFile) {
    urlBukti = await uploadBuktiKeuangan(payload.buktiFile, idTrx);
  }

  const { data, error } = await sb
    .from("keuangan_ptsl")
    .insert({
      id_transaksi: idTrx,
      tanggal: new Date().toISOString(),
      jenis: payload.jenis,
      id_pemohon: payload.id_pemohon || "-",
      nominal: payload.nominal,
      keterangan: payload.keterangan || "-",
      url_bukti: urlBukti,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  await logAktivitas(
    "TRANSAKSI KEUANGAN",
    payload.id_pemohon || idTrx,
    `${idTrx} | ${payload.jenis} | Rp ${payload.nominal.toLocaleString("id-ID")}`
  );
  return data as KeuanganPtslRow;
}

export async function updateTransaksiKeuangan(
  idTrx: string,
  payload: {
    jenis: string;
    id_pemohon: string;
    nominal: number;
    keterangan: string;
    buktiFile?: File | null;
  }
): Promise<KeuanganPtslRow> {
  const sb = getSupabaseClient();
  const updateBody: Record<string, unknown> = {
    jenis: payload.jenis,
    id_pemohon: payload.id_pemohon || "-",
    nominal: payload.nominal,
    keterangan: payload.keterangan || "-",
  };
  if (payload.buktiFile) {
    updateBody.url_bukti = await uploadBuktiKeuangan(payload.buktiFile, idTrx);
  }

  const { data, error } = await sb
    .from("keuangan_ptsl")
    .update(updateBody)
    .eq("id_transaksi", idTrx)
    .select()
    .single();

  if (error) throw new Error(error.message);
  await logAktivitas(
    "EDIT TRANSAKSI KEUANGAN",
    payload.id_pemohon || idTrx,
    `${idTrx} | ${payload.jenis} | Rp ${payload.nominal.toLocaleString("id-ID")}`
  );
  return data as KeuanganPtslRow;
}

export async function deleteTransaksiKeuangan(idTrx: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb
    .from("keuangan_ptsl")
    .delete()
    .eq("id_transaksi", idTrx);
  if (error) throw new Error(error.message);
  await logAktivitas("HAPUS TRANSAKSI", idTrx, "Transaksi keuangan dihapus");
}
