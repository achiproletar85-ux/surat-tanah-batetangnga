"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  UploadCloud,
  ExternalLink,
  Trash2,
  CheckCircle2,
  RefreshCw,
  HardDrive,
} from "lucide-react";
import { PendaftaranRow, UploadRow } from "@/types/pendaftaran";
import {
  deleteUploadedFile,
  getAllUploadedFiles,
  uploadMultipleFiles,
} from "@/lib/api";
import { formatTanggalIndo } from "@/lib/utils";

interface FilesTabProps {
  pendaftaranList: PendaftaranRow[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const JENIS_DOKUMEN_LIST = [
  "KK",
  "KTP PEMBERI HIBAH",
  "KTP PENERIMA HIBAH",
  "KTP PENJUAL",
  "KTP PEMBELI",
  "KTP AHLI WARIS",
  "BUKTI BAYAR",
  "SURAT KEMATIAN",
  "DOKUMEN LAIN",
];

export default function FilesTab({
  pendaftaranList,
  onSuccess,
  onError,
}: FilesTabProps) {
  const [files, setFiles] = useState<UploadRow[]>([]);
  const [regIdFilter, setRegIdFilter] = useState("");
  const [loading, setLoading] = useState(false);

  // Form Upload Baru Berdasarkan ID Pemohon
  const [uploadRegId, setUploadRegId] = useState("");
  const [jenisUpload, setJenisUpload] = useState("KK");
  const [pickedFiles, setPickedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  const pendaftaranMap = useMemo(() => {
    const m: Record<string, PendaftaranRow> = {};
    for (const p of pendaftaranList) {
      m[p.id.toUpperCase()] = p;
    }
    return m;
  }, [pendaftaranList]);

  const matchedPemohon = useMemo(() => {
    const q = uploadRegId.trim().toUpperCase();
    if (!q) return null;
    if (pendaftaranMap[q]) return pendaftaranMap[q];
    if (q.length >= 3) {
      return (
        pendaftaranList.find(
          (p) =>
            p.id.toUpperCase().includes(q) ||
            p.nama.toUpperCase() === q
        ) || null
      );
    }
    return null;
  }, [uploadRegId, pendaftaranList, pendaftaranMap]);

  async function loadFiles(filter = regIdFilter) {
    setLoading(true);
    try {
      const list = await getAllUploadedFiles(filter);
      setFiles(list);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal memuat file");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFiles("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    const targetId = matchedPemohon?.id || uploadRegId.trim().toUpperCase();
    if (!targetId) {
      onError("Masukkan ID Pemohon terlebih dahulu (contoh: REG-215568)!");
      return;
    }
    if (pickedFiles.length === 0) {
      onError("Pilih minimal 1 file PDF atau gambar untuk diupload!");
      return;
    }

    setUploading(true);
    try {
      const saved = await uploadMultipleFiles(
        pickedFiles.map((file) => ({ file, jenisUpload })),
        targetId
      );
      const isDrive = saved.some((s) =>
        (s.file_url || "").includes("drive.google.com")
      );
      onSuccess(
        isDrive
          ? `${saved.length} file tersimpan di Google Drive & link dicatat ke Supabase (${targetId})!`
          : `${saved.length} file tersimpan & link dicatat ke Supabase (${targetId})!`
      );
      setPickedFiles([]);
      loadFiles(regIdFilter);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal mengupload file");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(f: UploadRow) {
    if (!confirm(`Yakin hapus file "${f.file_name}"?`)) return;
    try {
      await deleteUploadedFile(f.id, f.storage_path, f.id_registrasi);
      onSuccess("File berhasil dihapus");
      loadFiles();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menghapus file");
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Form Upload File Berdasarkan ID Pemohon */}
      <form
        onSubmit={handleUpload}
        className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-3">
          <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700 shrink-0">
            <UploadCloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Upload Dokumen Berdasarkan ID Pemohon
            </h3>
            <p className="text-[11px] text-slate-500">
              Masukkan <strong>ID Registrasi (`REG-...`)</strong> pemohon, pilih jenis berkas, lalu upload. Link file otomatis tersimpan di Supabase.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              ID Pemohon Surat *
            </label>
            <input
              type="text"
              value={uploadRegId}
              onChange={(e) => setUploadRegId(e.target.value)}
              placeholder="Contoh: REG-215568"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-mono font-bold bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
            />
            {matchedPemohon && (
              <div className="mt-1.5 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {matchedPemohon.nama} ({matchedPemohon.id}) •{" "}
                  {matchedPemohon.layanan}
                </span>
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Jenis Dokumen
            </label>
            <select
              value={jenisUpload}
              onChange={(e) => setJenisUpload(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
            >
              {JENIS_DOKUMEN_LIST.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Pilih File (PDF / Gambar) *
            </label>
            <input
              type="file"
              multiple
              accept=".pdf,image/*"
              onChange={(e) =>
                setPickedFiles(e.target.files ? Array.from(e.target.files) : [])
              }
              className="w-full text-[11px] text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </div>

          <div className="md:col-span-2 md:pt-5">
            <button
              type="submit"
              disabled={uploading}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm transition"
            >
              {uploading ? "Mengupload..." : "Upload File"}
            </button>
          </div>
        </div>
      </form>

      {/* 2. Pencarian & Daftar File */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-2 flex-1 min-w-[220px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={regIdFilter}
              onChange={(e) => setRegIdFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") loadFiles(regIdFilter);
              }}
              placeholder="Cari berdasarkan ID Registrasi (contoh: REG-215568)..."
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>
          <button
            onClick={() => loadFiles(regIdFilter)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
          >
            Cari
          </button>
          <button
            onClick={() => {
              setRegIdFilter("");
              loadFiles("");
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-slate-200 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3 px-3.5">ID & Pemohon</th>
                <th className="py-3 px-3.5">Jenis Dokumen</th>
                <th className="py-3 px-3.5">Nama File & Penyimpanan</th>
                <th className="py-3 px-3.5">Tanggal</th>
                <th className="py-3 px-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    ⏳ Memuat daftar file...
                  </td>
                </tr>
              ) : files.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    📭 Tidak ada file ditemukan
                  </td>
                </tr>
              ) : (
                files.map((f) => {
                  const pemohon = pendaftaranMap[f.id_registrasi.toUpperCase()];
                  const isDrive = (f.file_url || "").includes(
                    "drive.google.com"
                  );
                  return (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3.5">
                        <div className="font-mono font-bold text-indigo-600">
                          {f.id_registrasi}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold">
                          {pemohon ? pemohon.nama : "-"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          {f.jenis_upload}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium text-slate-800">
                          {f.file_name}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[10px] mt-0.5 font-semibold text-slate-500">
                          <HardDrive className="w-3 h-3" />
                          <span>
                            {isDrive ? "Google Drive" : "Supabase Storage"}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-500 whitespace-nowrap">
                        {formatTanggalIndo(f.created_at)}
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap space-x-1.5">
                        <a
                          href={f.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold"
                        >
                          <ExternalLink className="w-3 h-3" /> Lihat
                        </a>
                        <button
                          onClick={() => handleDelete(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
