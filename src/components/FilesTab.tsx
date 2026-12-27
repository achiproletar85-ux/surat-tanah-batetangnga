"use client";

import React, { useEffect, useState } from "react";
import { UploadRow } from "@/types/pendaftaran";
import { deleteUploadedFile, getAllUploadedFiles } from "@/lib/api";
import { formatTanggalIndo } from "@/lib/utils";

interface FilesTabProps {
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function FilesTab({ onSuccess, onError }: FilesTabProps) {
  const [files, setFiles] = useState<UploadRow[]>([]);
  const [regId, setRegId] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadFiles(filter = regId) {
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
    <div className="space-y-4">
      <div className="flex gap-2 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <input
          type="text"
          value={regId}
          onChange={(e) => setRegId(e.target.value)}
          placeholder="🔍 Cari berdasarkan ID Registrasi (contoh: REG-215568)..."
          className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs"
        />
        <button
          onClick={() => loadFiles(regId)}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
        >
          🔍 Cari
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
              <th className="p-3">ID Registrasi</th>
              <th className="p-3">Jenis</th>
              <th className="p-3">Nama File</th>
              <th className="p-3">Tanggal</th>
              <th className="p-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-400">
                  ⏳ Memuat file...
                </td>
              </tr>
            ) : files.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-400">
                  📭 Tidak ada file ditemukan
                </td>
              </tr>
            ) : (
              files.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono font-bold text-indigo-600">
                    {f.id_registrasi}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                      {f.jenis_upload}
                    </span>
                  </td>
                  <td className="p-3 text-slate-700">{f.file_name}</td>
                  <td className="p-3 text-slate-500">
                    {formatTanggalIndo(f.created_at)}
                  </td>
                  <td className="p-3 text-center space-x-2">
                    <a
                      href={f.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block px-2.5 py-1 rounded bg-blue-100 text-blue-800 text-[11px] font-semibold"
                    >
                      📄 Lihat
                    </a>
                    <button
                      onClick={() => handleDelete(f)}
                      className="px-2.5 py-1 rounded bg-red-100 text-red-800 text-[11px] font-semibold"
                    >
                      🗑️ Hapus
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
