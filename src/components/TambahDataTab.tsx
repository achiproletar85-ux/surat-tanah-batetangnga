"use client";

import React, { useState } from "react";
import {
  DUSUN_LIST,
  DataRaw,
  JENIS_TANAH_LIST,
  LayananType,
  PendaftaranRow,
} from "@/types/pendaftaran";
import {
  cariPemohonByNama,
  saveDataToServer,
  uploadMultipleFiles,
} from "@/lib/api";
import { formatRupiahInput, terbilang } from "@/lib/utils";

interface TambahDataTabProps {
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onSaved: () => void;
}

export default function TambahDataTab({
  onSuccess,
  onError,
  onSaved,
}: TambahDataTabProps) {
  const [layanan, setLayanan] = useState<LayananType | "">("");
  const [formData, setFormData] = useState<DataRaw>({
    status_bayar: "LUNAS",
    jumlah_anak: "0",
  });
  const [autoFill, setAutoFill] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState<PendaftaranRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [filesMap, setFilesMap] = useState<Record<string, File[]>>({});
  const [submitting, setSubmitting] = useState(false);

  function updateField(key: string, val: string) {
    setFormData((prev) => ({ ...prev, [key]: val }));
  }

  function handleSelectLayanan(l: LayananType) {
    setLayanan(l);
    setFormData({ status_bayar: "LUNAS", jumlah_anak: "0" });
    setAutoFill(false);
    setFilesMap({});
  }

  function handleAutoFillToggle(checked: boolean) {
    setAutoFill(checked);
    if (!checked) return;
    if (!formData.nama_lengkap) {
      onError("Isi Nama Lengkap pemohon terlebih dahulu!");
      setAutoFill(false);
      return;
    }
    if (layanan === "HIBAH") {
      setFormData((p) => ({
        ...p,
        penerima_nama: p.nama_lengkap || "",
        penerima_alamat: p.alamat || "",
      }));
    } else if (layanan === "JUALBELI") {
      setFormData((p) => ({
        ...p,
        pembeli_nama: p.nama_lengkap || "",
        pembeli_alamat: p.alamat || "",
      }));
    }
  }

  async function handleCariPemohon() {
    if (searchKeyword.trim().length < 2) {
      onError("Ketik minimal 2 karakter untuk mencari");
      return;
    }
    setSearching(true);
    try {
      const res = await cariPemohonByNama(searchKeyword);
      setSearchResults(res);
    } finally {
      setSearching(false);
    }
  }

  function handleIsiDariPemohon(row: PendaftaranRow) {
    const raw = row.data_raw || {};
    setFormData((prev) => ({
      ...prev,
      nama_lengkap: raw.nama_lengkap || row.nama,
      nik: raw.nik || "",
      alamat: raw.alamat || "",
      no_hp: raw.no_hp || row.hp || "",
      ...(layanan === "HIBAH"
        ? {
            penerima_nama: raw.penerima_nama || raw.nama_lengkap || row.nama,
            penerima_alamat: raw.penerima_alamat || raw.alamat || "",
          }
        : {}),
      ...(layanan === "JUALBELI"
        ? {
            pembeli_nama: raw.pembeli_nama || raw.nama_lengkap || row.nama,
            pembeli_alamat: raw.pembeli_alamat || raw.alamat || "",
          }
        : {}),
    }));
    onSuccess(`Data pemohon "${row.nama}" berhasil diisikan!`);
  }

  function handleFileChange(jenis: string, fileList: FileList | null) {
    if (!fileList) return;
    setFilesMap((prev) => ({ ...prev, [jenis]: Array.from(fileList) }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!layanan) {
      onError("Pilih jenis layanan terlebih dahulu!");
      return;
    }
    if (layanan !== "AHLIWARIS" && !formData.nama_lengkap?.trim()) {
      onError("Nama lengkap pemohon wajib diisi!");
      return;
    }
    if (layanan === "AHLIWARIS" && !formData.almarhum_nama?.trim()) {
      onError("Nama almarhum wajib diisi!");
      return;
    }
    if (!formData.no_hp?.trim()) {
      onError("Nomor HP wajib diisi!");
      return;
    }

    setSubmitting(true);
    try {
      const saved = await saveDataToServer({ layanan, data: formData });

      const allFiles: { file: File; jenisUpload: string }[] = [];
      for (const [jenis, list] of Object.entries(filesMap)) {
        for (const f of list) {
          allFiles.push({ file: f, jenisUpload: jenis });
        }
      }

      if (allFiles.length > 0) {
        await uploadMultipleFiles(allFiles, saved.id);
        onSuccess(
          `Data & ${allFiles.length} file berhasil disimpan! ID: ${saved.id}`
        );
      } else {
        onSuccess(`Data berhasil disimpan! ID: ${saved.id}`);
      }

      setLayanan("");
      setFormData({ status_bayar: "LUNAS", jumlah_anak: "0" });
      setFilesMap({});
      onSaved();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menyimpan data");
    } finally {
      setSubmitting(false);
    }
  }

  const jmlAnak = Math.min(20, Math.max(0, parseInt(formData.jumlah_anak || "0", 10) || 0));

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-4xl">
      {/* Pilih Layanan */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
          🎯 Pilih Jenis Layanan
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              ["HIBAH", "🎁 Hibah"],
              ["JUALBELI", "🤝 Jual Beli"],
              ["AHLIWARIS", "👨‍👩‍👧 Ahli Waris"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => handleSelectLayanan(val)}
              className={`p-3 rounded-xl border-2 text-xs font-bold transition ${
                layanan === val
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {layanan && (
        <>
          {/* Cari Pemohon Sebelumnya */}
          <div className="bg-amber-50 rounded-xl p-5 border-2 border-amber-300">
            <h4 className="text-xs font-bold text-amber-800 mb-1">
              ⚡ Cari Pemohon Sebelumnya
            </h4>
            <p className="text-[11px] text-amber-700 mb-3">
              Cari data pemohon yang pernah terdaftar di Supabase untuk pengisian cepat.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="🔍 Ketik nama pemohon..."
                className="flex-1 px-3 py-2 border-2 border-amber-400 rounded-lg text-xs bg-white"
              />
              <button
                type="button"
                onClick={handleCariPemohon}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
              >
                {searching ? "⏳..." : "🔍 CARI"}
              </button>
            </div>
            {searchResults.length > 0 && (
              <div className="mt-3 space-y-1.5 max-h-48 overflow-y-auto">
                {searchResults.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleIsiDariPemohon(item)}
                    className="p-2.5 bg-white border border-amber-200 rounded-lg cursor-pointer hover:bg-amber-100/60 flex justify-between items-center text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        👤 {item.nama}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        📱 {item.hp} • 🆔 {item.id}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-600">
                      Pilih →
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nomor Surat */}
          <div className="bg-violet-50 rounded-xl p-5 border-l-4 border-violet-500">
            <h4 className="text-xs font-bold text-violet-700 mb-2">
              📄 Nomor Surat (Opsional)
            </h4>
            <input
              type="text"
              value={formData._nomorSuratTercetak || ""}
              onChange={(e) => updateField("_nomorSuratTercetak", e.target.value)}
              placeholder="Contoh: 145-228/Des.Bat/560/04/2026"
              className="w-full px-3 py-2 border-2 border-violet-400 rounded-lg text-xs font-mono font-semibold bg-white"
            />
          </div>

          {/* Data Diri Pemohon */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-slate-800 border-b pb-2">
              📋 Data Diri Pemohon
            </h4>
            {layanan !== "AHLIWARIS" && (
              <label className="flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFill}
                  onChange={(e) => handleAutoFillToggle(e.target.checked)}
                />
                Data Pemohon = Penerima / Pembeli (centang untuk isi otomatis)
              </label>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required={layanan !== "AHLIWARIS"}
                  value={formData.nama_lengkap || ""}
                  onChange={(e) => updateField("nama_lengkap", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  NIK
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={formData.nik || ""}
                  onChange={(e) => updateField("nik", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  No HP *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="08xxxxxxxxxx"
                  value={formData.no_hp || ""}
                  onChange={(e) => updateField("no_hp", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Alamat Pemohon
                </label>
                <input
                  type="text"
                  value={formData.alamat || ""}
                  onChange={(e) => updateField("alamat", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>
          </div>

          {/* HIBAH */}
          {layanan === "HIBAH" && (
            <>
              <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-rose-600 border-b pb-2">
                  A. Pemberi Hibah (Pihak Pertama)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Nama Lengkap"
                    value={formData.pemberi_nama || ""}
                    onChange={(e) => updateField("pemberi_nama", e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Tempat Lahir"
                    value={formData.pemberi_tempat_lahir || ""}
                    onChange={(e) =>
                      updateField("pemberi_tempat_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    type="date"
                    value={formData.pemberi_tanggal_lahir || ""}
                    onChange={(e) =>
                      updateField("pemberi_tanggal_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Pekerjaan"
                    value={formData.pemberi_pekerjaan || ""}
                    onChange={(e) =>
                      updateField("pemberi_pekerjaan", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Alamat Pemberi Hibah"
                  value={formData.pemberi_alamat || ""}
                  onChange={(e) => updateField("pemberi_alamat", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-sky-600 border-b pb-2">
                  B. Penerima Hibah (Pihak Kedua)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Nama Lengkap"
                    value={formData.penerima_nama || ""}
                    onChange={(e) => updateField("penerima_nama", e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Tempat Lahir"
                    value={formData.penerima_tempat_lahir || ""}
                    onChange={(e) =>
                      updateField("penerima_tempat_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    type="date"
                    value={formData.penerima_tanggal_lahir || ""}
                    onChange={(e) =>
                      updateField("penerima_tanggal_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Pekerjaan"
                    value={formData.penerima_pekerjaan || ""}
                    onChange={(e) =>
                      updateField("penerima_pekerjaan", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Alamat Penerima Hibah"
                  value={formData.penerima_alamat || ""}
                  onChange={(e) => updateField("penerima_alamat", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </>
          )}

          {/* JUAL BELI */}
          {layanan === "JUALBELI" && (
            <>
              <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Status Pembayaran
                </label>
                <select
                  value={formData.status_bayar || "LUNAS"}
                  onChange={(e) => updateField("status_bayar", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                >
                  <option value="LUNAS">✅ LUNAS</option>
                  <option value="BELUM LUNAS">⚠️ BELUM LUNAS</option>
                </select>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-orange-600 border-b pb-2">
                  A. Penjual (Pihak Pertama)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Nama Lengkap"
                    value={formData.penjual_nama || ""}
                    onChange={(e) => updateField("penjual_nama", e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Tempat Lahir"
                    value={formData.penjual_tempat_lahir || ""}
                    onChange={(e) =>
                      updateField("penjual_tempat_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    type="date"
                    value={formData.penjual_tanggal_lahir || ""}
                    onChange={(e) =>
                      updateField("penjual_tanggal_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Pekerjaan"
                    value={formData.penjual_pekerjaan || ""}
                    onChange={(e) =>
                      updateField("penjual_pekerjaan", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Alamat Penjual"
                  value={formData.penjual_alamat || ""}
                  onChange={(e) => updateField("penjual_alamat", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-emerald-600 border-b pb-2">
                  B. Pembeli (Pihak Kedua)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Nama Lengkap"
                    value={formData.pembeli_nama || ""}
                    onChange={(e) => updateField("pembeli_nama", e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Tempat Lahir"
                    value={formData.pembeli_tempat_lahir || ""}
                    onChange={(e) =>
                      updateField("pembeli_tempat_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    type="date"
                    value={formData.pembeli_tanggal_lahir || ""}
                    onChange={(e) =>
                      updateField("pembeli_tanggal_lahir", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Pekerjaan"
                    value={formData.pembeli_pekerjaan || ""}
                    onChange={(e) =>
                      updateField("pembeli_pekerjaan", e.target.value)
                    }
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Alamat Pembeli"
                  value={formData.pembeli_alamat || ""}
                  onChange={(e) => updateField("pembeli_alamat", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="bg-violet-50 rounded-xl p-5 border-l-4 border-violet-500 space-y-3">
                <h4 className="text-xs font-bold text-violet-700">
                  C. Harga Transaksi
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Harga Pembelian (Rp)"
                    value={formData.harga_pembelian || ""}
                    onChange={(e) => {
                      const formatted = formatRupiahInput(e.target.value);
                      const num = parseInt(e.target.value.replace(/\D/g, ""), 10);
                      setFormData((p) => ({
                        ...p,
                        harga_pembelian: formatted,
                        harga_terbilang:
                          num && !isNaN(num) ? `${terbilang(num)} Rupiah` : "",
                      }));
                    }}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                  />
                  <input
                    readOnly
                    placeholder="Terbilang otomatis"
                    value={formData.harga_terbilang || ""}
                    className="px-3 py-2 border border-emerald-200 rounded-lg text-xs bg-emerald-50 font-semibold"
                  />
                </div>
              </div>
            </>
          )}

          {/* AHLI WARIS */}
          {layanan === "AHLIWARIS" && (
            <>
              <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 border-b pb-2">
                  Data Almarhum (Pihak Pertama)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Nama Almarhum *"
                    required
                    value={formData.almarhum_nama || ""}
                    onChange={(e) => updateField("almarhum_nama", e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    placeholder="Nama Suami / Istri"
                    value={formData.pasangan_nama || ""}
                    onChange={(e) => updateField("pasangan_nama", e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-amber-600 border-b pb-2">
                  Ahli Waris (Anak)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={formData.jumlah_anak || "0"}
                    onChange={(e) => {
                      const n = parseInt(e.target.value, 10) || 0;
                      setFormData((p) => ({
                        ...p,
                        jumlah_anak: e.target.value,
                        jumlah_anak_terbilang: n > 0 ? terbilang(n) : "",
                      }));
                    }}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    readOnly
                    value={formData.jumlah_anak_terbilang || ""}
                    placeholder="Terbilang jumlah anak"
                    className="px-3 py-2 border border-amber-200 rounded-lg text-xs bg-amber-50"
                  />
                </div>
                {Array.from({ length: jmlAnak }, (_, idx) => {
                  const i = idx + 1;
                  return (
                    <div
                      key={i}
                      className="p-3 bg-amber-50 border border-dashed border-amber-300 rounded-lg space-y-2"
                    >
                      <div className="text-xs font-bold text-amber-900">
                        Anak ke-{i}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          placeholder="Nama"
                          value={formData[`anak_${i}_nama`] || ""}
                          onChange={(e) =>
                            updateField(`anak_${i}_nama`, e.target.value)
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                        />
                        <input
                          placeholder="Tempat Lahir"
                          value={formData[`anak_${i}_tempat_lahir`] || ""}
                          onChange={(e) =>
                            updateField(`anak_${i}_tempat_lahir`, e.target.value)
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                        />
                        <input
                          type="date"
                          value={formData[`anak_${i}_tanggal_lahir`] || ""}
                          onChange={(e) =>
                            updateField(`anak_${i}_tanggal_lahir`, e.target.value)
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                        />
                        <input
                          placeholder="Pekerjaan"
                          value={formData[`anak_${i}_pekerjaan`] || ""}
                          onChange={(e) =>
                            updateField(`anak_${i}_pekerjaan`, e.target.value)
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                        />
                      </div>
                      <input
                        placeholder="Alamat"
                        value={formData[`anak_${i}_alamat`] || ""}
                        onChange={(e) =>
                          updateField(`anak_${i}_alamat`, e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                      />
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Data Tanah & Batas & Saksi */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-emerald-600 border-b pb-2">
              🌍 Data Tanah
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={formData.jenis_tanah || ""}
                onChange={(e) => updateField("jenis_tanah", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="">Pilih Jenis Tanah</option>
                {JENIS_TANAH_LIST.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Luas Tanah (M²)"
                value={formData.luas_tanah || ""}
                onChange={(e) => updateField("luas_tanah", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <select
                value={formData.dusun || ""}
                onChange={(e) => updateField("dusun", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="">Pilih Dusun</option>
                {DUSUN_LIST.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Tahun Pemberian / Perolehan"
                value={formData.tahun_pemberian || ""}
                onChange={(e) => updateField("tahun_pemberian", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Alamat Lengkap Lokasi Tanah"
              value={formData.alamat_tanah || ""}
              onChange={(e) => updateField("alamat_tanah", e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 border-b pb-2">
              📐 Batas Tanah & 👥 Saksi
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                placeholder="Batas Utara"
                value={formData.batas_utara || ""}
                onChange={(e) => updateField("batas_utara", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                placeholder="Batas Timur"
                value={formData.batas_timur || ""}
                onChange={(e) => updateField("batas_timur", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                placeholder="Batas Selatan"
                value={formData.batas_selatan || ""}
                onChange={(e) => updateField("batas_selatan", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                placeholder="Batas Barat"
                value={formData.batas_barat || ""}
                onChange={(e) => updateField("batas_barat", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                placeholder="Saksi 1"
                value={formData.saksi1_nama || ""}
                onChange={(e) => updateField("saksi1_nama", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                placeholder="Saksi 2"
                value={formData.saksi2_nama || ""}
                onChange={(e) => updateField("saksi2_nama", e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Upload PDF ke Supabase Storage */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-pink-600 border-b pb-2">
              📎 Upload Dokumen PDF (Supabase Storage)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                <label className="font-bold block mb-1">1. Kartu Keluarga (KK)</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileChange("KK", e.target.files)}
                />
              </div>
              <div className="p-3 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                <label className="font-bold block mb-1">2. KTP Pihak Pertama</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileChange("KTP PIHAK 1", e.target.files)}
                />
              </div>
              <div className="p-3 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                <label className="font-bold block mb-1">3. KTP Pihak Kedua</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileChange("KTP PIHAK 2", e.target.files)}
                />
              </div>
              <div className="p-3 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
                <label className="font-bold block mb-1">4. Dokumen Tambahan</label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileChange("DOKUMEN LAIN", e.target.files)}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold shadow"
          >
            {submitting ? "⏳ Menyimpan ke Supabase..." : "💾 Simpan Data Pendaftaran"}
          </button>
        </>
      )}
    </form>
  );
}
