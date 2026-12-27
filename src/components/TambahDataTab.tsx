"use client";

import React, { useState } from "react";
import {
  Gift,
  Handshake,
  Users,
  Search,
  RefreshCw,
  Copy,
  FileText,
  User,
  MapPin,
  Compass,
  UploadCloud,
  Save,
  RotateCcw,
  CheckCircle2,
  X,
} from "lucide-react";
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
  updateAllData,
  uploadMultipleFiles,
} from "@/lib/api";
import { formatRupiahInput, terbilang } from "@/lib/utils";

interface TambahDataTabProps {
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onSaved: () => void;
}

const inputCls =
  "w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition";

const labelCls =
  "block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1";

export default function TambahDataTab({
  onSuccess,
  onError,
  onSaved,
}: TambahDataTabProps) {
  const [layanan, setLayanan] = useState<LayananType | "">("");
  const [targetRecord, setTargetRecord] = useState<PendaftaranRow | null>(null);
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

  function mapPartyFieldsForService(
    src: DataRaw,
    targetService: LayananType,
    fallbackName: string
  ): DataRaw {
    const namaPemohon = src.nama_lengkap || fallbackName || "";
    const alamatPemohon = src.alamat || "";

    const existingPihak1Nama =
      src.pemberi_nama || src.penjual_nama || src.almarhum_nama || "";
    const existingPihak1Tempat =
      src.pemberi_tempat_lahir || src.penjual_tempat_lahir || "";
    const existingPihak1Tgl =
      src.pemberi_tanggal_lahir || src.penjual_tanggal_lahir || "";
    const existingPihak1Pekerjaan =
      src.pemberi_pekerjaan || src.penjual_pekerjaan || "";
    const existingPihak1Alamat =
      src.pemberi_alamat || src.penjual_alamat || "";

    const existingPihak2Nama =
      src.penerima_nama || src.pembeli_nama || namaPemohon;
    const existingPihak2Tempat =
      src.penerima_tempat_lahir || src.pembeli_tempat_lahir || "";
    const existingPihak2Tgl =
      src.penerima_tanggal_lahir || src.pembeli_tanggal_lahir || "";
    const existingPihak2Pekerjaan =
      src.penerima_pekerjaan || src.pembeli_pekerjaan || "";
    const existingPihak2Alamat =
      src.penerima_alamat || src.pembeli_alamat || alamatPemohon;

    if (targetService === "HIBAH") {
      return {
        ...src,
        pemberi_nama: src.pemberi_nama || existingPihak1Nama,
        pemberi_tempat_lahir: src.pemberi_tempat_lahir || existingPihak1Tempat,
        pemberi_tanggal_lahir: src.pemberi_tanggal_lahir || existingPihak1Tgl,
        pemberi_pekerjaan: src.pemberi_pekerjaan || existingPihak1Pekerjaan,
        pemberi_alamat: src.pemberi_alamat || existingPihak1Alamat,
        penerima_nama: src.penerima_nama || existingPihak2Nama,
        penerima_tempat_lahir: src.penerima_tempat_lahir || existingPihak2Tempat,
        penerima_tanggal_lahir: src.penerima_tanggal_lahir || existingPihak2Tgl,
        penerima_pekerjaan: src.penerima_pekerjaan || existingPihak2Pekerjaan,
        penerima_alamat: src.penerima_alamat || existingPihak2Alamat,
      };
    }

    if (targetService === "JUALBELI") {
      return {
        ...src,
        status_bayar: src.status_bayar || "LUNAS",
        penjual_nama: src.penjual_nama || existingPihak1Nama,
        penjual_tempat_lahir: src.penjual_tempat_lahir || existingPihak1Tempat,
        penjual_tanggal_lahir: src.penjual_tanggal_lahir || existingPihak1Tgl,
        penjual_pekerjaan: src.penjual_pekerjaan || existingPihak1Pekerjaan,
        penjual_alamat: src.penjual_alamat || existingPihak1Alamat,
        pembeli_nama: src.pembeli_nama || existingPihak2Nama,
        pembeli_tempat_lahir: src.pembeli_tempat_lahir || existingPihak2Tempat,
        pembeli_tanggal_lahir: src.pembeli_tanggal_lahir || existingPihak2Tgl,
        pembeli_pekerjaan: src.pembeli_pekerjaan || existingPihak2Pekerjaan,
        pembeli_alamat: src.pembeli_alamat || existingPihak2Alamat,
      };
    }

    return {
      ...src,
      almarhum_nama: src.almarhum_nama || existingPihak1Nama,
      jumlah_anak: src.jumlah_anak || "0",
    };
  }

  function handleSelectLayanan(l: LayananType) {
    setLayanan(l);
    if (targetRecord) {
      setFormData((prev) => mapPartyFieldsForService(prev, l, targetRecord.nama));
    } else if (!layanan) {
      setFormData({ status_bayar: "LUNAS", jumlah_anak: "0" });
      setAutoFill(false);
      setFilesMap({});
    }
  }

  function handleResetForm() {
    setTargetRecord(null);
    setFormData({ status_bayar: "LUNAS", jumlah_anak: "0" });
    setAutoFill(false);
    setFilesMap({});
    setSearchKeyword("");
    setSearchResults([]);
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
      if (res.length === 0) {
        onError("Tidak ditemukan data yang cocok.");
      }
    } finally {
      setSearching(false);
    }
  }

  function handleIsiDariPemohon(row: PendaftaranRow) {
    setTargetRecord(null);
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
    onSuccess(`Data pemohon "${row.nama}" disalin (akan dibuat ID baru saat disimpan).`);
  }

  function handleTarikUntukUbahLayanan(row: PendaftaranRow) {
    if (!layanan) return;
    const raw = { ...(row.data_raw || {}) };
    raw.nama_lengkap = raw.nama_lengkap || row.nama;
    raw.no_hp = raw.no_hp || row.hp || "";

    const mapped = mapPartyFieldsForService(raw, layanan, row.nama);
    setTargetRecord(row);
    setFormData(mapped);
    onSuccess(
      `Seluruh data ${row.id} (${row.layanan}) ditarik ke ${layanan}. Kode ID tetap ${row.id}!`
    );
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
      let savedId = "";

      if (targetRecord) {
        const namaSimpan =
          formData.nama_lengkap?.trim() ||
          formData.almarhum_nama?.trim() ||
          targetRecord.nama;
        const hpSimpan = formData.no_hp?.trim() || targetRecord.hp || "";
        const updated = await updateAllData(targetRecord.id, {
          layanan,
          nama: namaSimpan,
          hp: hpSimpan,
          status: targetRecord.status_berkas,
          catatan: targetRecord.catatan_admin || "",
          rawData: formData,
        });
        savedId = updated.id;
      } else {
        const saved = await saveDataToServer({ layanan, data: formData });
        savedId = saved.id;
      }

      const allFiles: { file: File; jenisUpload: string }[] = [];
      for (const [jenis, list] of Object.entries(filesMap)) {
        for (const f of list) {
          allFiles.push({ file: f, jenisUpload: jenis });
        }
      }

      if (allFiles.length > 0) {
        await uploadMultipleFiles(allFiles, savedId);
        onSuccess(
          targetRecord
            ? `Layanan diubah ke ${layanan} & ${allFiles.length} file disimpan! ID tetap: ${savedId}`
            : `Data & ${allFiles.length} file berhasil disimpan! ID: ${savedId}`
        );
      } else {
        onSuccess(
          targetRecord
            ? `Data berhasil diubah ke layanan ${layanan}! Kode ID tetap: ${savedId}`
            : `Data berhasil disimpan! ID: ${savedId}`
        );
      }

      setLayanan("");
      handleResetForm();
      onSaved();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menyimpan data");
    } finally {
      setSubmitting(false);
    }
  }

  const jmlAnak = Math.min(
    20,
    Math.max(0, parseInt(formData.jumlah_anak || "0", 10) || 0)
  );

  const serviceCards: {
    id: LayananType;
    title: string;
    desc: string;
    icon: React.ReactNode;
    activeRing: string;
    iconBg: string;
  }[] = [
    {
      id: "HIBAH",
      title: "Hibah Tanah",
      desc: "Pemberian hak tanah antar pihak",
      icon: <Gift className="w-5 h-5 text-rose-600" />,
      activeRing: "border-rose-500 bg-rose-50/70 ring-2 ring-rose-500/20",
      iconBg: "bg-rose-100",
    },
    {
      id: "JUALBELI",
      title: "Jual Beli / Pengoperan",
      desc: "Pengalihan hak dengan transaksi",
      icon: <Handshake className="w-5 h-5 text-orange-600" />,
      activeRing: "border-orange-500 bg-orange-50/70 ring-2 ring-orange-500/20",
      iconBg: "bg-orange-100",
    },
    {
      id: "AHLIWARIS",
      title: "Ahli Waris",
      desc: "Pembagian tanah warisan keluarga",
      icon: <Users className="w-5 h-5 text-amber-600" />,
      activeRing: "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20",
      iconBg: "bg-amber-100",
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-5xl">
      {/* 1. Pilih Jenis Layanan (Kartu Pilihan Modern) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              1. Pilih Jenis Layanan Surat
            </h4>
            <p className="text-[11px] text-slate-500">
              Pilih jenis layanan baru atau tujuan pindah layanan
            </p>
          </div>
          {layanan && (
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Form
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {serviceCards.map((c) => {
            const active = layanan === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectLayanan(c.id)}
                className={`relative p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 ${
                  active
                    ? c.activeRing
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                }`}
              >
                <div className={`p-2.5 rounded-xl shrink-0 ${c.iconBg}`}>
                  {c.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-slate-900">
                    {c.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {c.desc}
                  </div>
                </div>
                {active && (
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {layanan && (
        <>
          {/* Banner Mode Pindah Layanan (ID Tetap) */}
          {targetRecord && (
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-2xl p-4 shadow-md flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-extrabold text-sm flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" />
                  Mode Pindah Layanan — Kode ID Tetap:{" "}
                  <span className="font-mono bg-white/20 px-2 py-0.5 rounded-lg">
                    {targetRecord.id}
                  </span>
                </div>
                <div className="text-[11px] text-indigo-100 mt-1">
                  Layanan awal: <strong>{targetRecord.layanan}</strong> →
                  Diubah ke: <strong>{layanan}</strong> (data tanah, batas,
                  saksi, dan file lampiran lama tetap aman).
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTargetRecord(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition"
              >
                <X className="w-3.5 h-3.5" /> Batal (Buat ID Baru)
              </button>
            </div>
          )}

          {/* 2. Tarik Data Sebelumnya */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
            <div className="flex items-start gap-3 mb-3">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                <Search className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">
                  Tarik Data Sebelumnya (Opsional)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Cari berdasarkan <strong>Nama</strong> atau{" "}
                  <strong>ID (REG-...)</strong> untuk menyalin pemohon atau{" "}
                  <strong>mengubah layanan dengan ID tetap</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCariPemohon();
                    }
                  }}
                  placeholder="Ketik nama pemohon atau ID (contoh: REG-996629)..."
                  className="w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none transition"
                />
              </div>
              <button
                type="button"
                onClick={handleCariPemohon}
                disabled={searching}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{searching ? "Mencari..." : "Cari Data"}</span>
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="mt-3 space-y-2 max-h-64 overflow-y-auto pr-1">
                {searchResults.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{item.nama}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-bold">
                          {item.layanan}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono font-bold text-indigo-600">
                          {item.id}
                        </span>{" "}
                        • 📱 {item.hp || "-"} • 🌱{" "}
                        {item.data_raw?.jenis_tanah || "-"} • 📍{" "}
                        {item.data_raw?.dusun || "-"}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleIsiDariPemohon(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold transition"
                      >
                        <Copy className="w-3 h-3" /> Salin Pemohon (ID Baru)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTarikUntukUbahLayanan(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shadow-xs transition"
                      >
                        <RefreshCw className="w-3 h-3" /> Tarik & Ubah Layanan (ID Tetap)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Nomor Surat & Data Diri Pemohon */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="p-1.5 rounded-lg bg-violet-100 text-violet-700">
                  <FileText className="w-4 h-4" />
                </span>
                <h4 className="text-xs font-extrabold text-slate-800">
                  Nomor Surat Tercetak
                </h4>
              </div>
              <div>
                <label className={labelCls}>Nomor Surat (Opsional)</label>
                <input
                  type="text"
                  value={formData._nomorSuratTercetak || ""}
                  onChange={(e) =>
                    updateField("_nomorSuratTercetak", e.target.value)
                  }
                  placeholder="145-228/Des.Bat/560/04/2026"
                  className={`${inputCls} font-mono font-semibold`}
                />
                <p className="text-[10px] text-slate-400 mt-1.5">
                  Kosongkan jika belum ada nomor surat resmi.
                </p>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                    <User className="w-4 h-4" />
                  </span>
                  <h4 className="text-xs font-extrabold text-slate-800">
                    Data Diri Pemohon
                  </h4>
                </div>
                {layanan !== "AHLIWARIS" && (
                  <label className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoFill}
                      onChange={(e) => handleAutoFillToggle(e.target.checked)}
                    />
                    Pemohon = {layanan === "HIBAH" ? "Penerima" : "Pembeli"}
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Nama Lengkap *</label>
                  <input
                    type="text"
                    required={layanan !== "AHLIWARIS"}
                    value={formData.nama_lengkap || ""}
                    onChange={(e) => updateField("nama_lengkap", e.target.value)}
                    placeholder="Nama lengkap sesuai KTP"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>NIK (16 Digit)</label>
                  <input
                    type="text"
                    maxLength={16}
                    value={formData.nik || ""}
                    onChange={(e) => updateField("nik", e.target.value)}
                    placeholder="7604xxxxxxxxxxxx"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Nomor HP / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    placeholder="08xxxxxxxxxx"
                    value={formData.no_hp || ""}
                    onChange={(e) => updateField("no_hp", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Alamat Pemohon</label>
                  <input
                    type="text"
                    value={formData.alamat || ""}
                    onChange={(e) => updateField("alamat", e.target.value)}
                    placeholder="Dusun / Desa pemohon"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4. Pihak Spesifik Layanan */}
          {layanan === "HIBAH" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl p-5 border border-rose-200/80 shadow-sm space-y-3">
                <h4 className="text-xs font-extrabold text-rose-700 border-b border-rose-100 pb-2">
                  A. Pemberi Hibah (Pihak Pertama)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Nama Lengkap</label>
                    <input
                      value={formData.pemberi_nama || ""}
                      onChange={(e) => updateField("pemberi_nama", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tempat Lahir</label>
                    <input
                      value={formData.pemberi_tempat_lahir || ""}
                      onChange={(e) =>
                        updateField("pemberi_tempat_lahir", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tanggal Lahir</label>
                    <input
                      type="date"
                      value={formData.pemberi_tanggal_lahir || ""}
                      onChange={(e) =>
                        updateField("pemberi_tanggal_lahir", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Pekerjaan</label>
                    <input
                      value={formData.pemberi_pekerjaan || ""}
                      onChange={(e) =>
                        updateField("pemberi_pekerjaan", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Alamat Pemberi Hibah</label>
                  <input
                    value={formData.pemberi_alamat || ""}
                    onChange={(e) => updateField("pemberi_alamat", e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-sky-200/80 shadow-sm space-y-3">
                <h4 className="text-xs font-extrabold text-sky-700 border-b border-sky-100 pb-2">
                  B. Penerima Hibah (Pihak Kedua)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Nama Lengkap</label>
                    <input
                      value={formData.penerima_nama || ""}
                      onChange={(e) => updateField("penerima_nama", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tempat Lahir</label>
                    <input
                      value={formData.penerima_tempat_lahir || ""}
                      onChange={(e) =>
                        updateField("penerima_tempat_lahir", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tanggal Lahir</label>
                    <input
                      type="date"
                      value={formData.penerima_tanggal_lahir || ""}
                      onChange={(e) =>
                        updateField("penerima_tanggal_lahir", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Pekerjaan</label>
                    <input
                      value={formData.penerima_pekerjaan || ""}
                      onChange={(e) =>
                        updateField("penerima_pekerjaan", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Alamat Penerima Hibah</label>
                  <input
                    value={formData.penerima_alamat || ""}
                    onChange={(e) =>
                      updateField("penerima_alamat", e.target.value)
                    }
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          )}

          {layanan === "JUALBELI" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-2xl p-5 border border-orange-200/80 shadow-sm space-y-3">
                  <h4 className="text-xs font-extrabold text-orange-700 border-b border-orange-100 pb-2">
                    A. Penjual (Pihak Pertama)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Nama Lengkap</label>
                      <input
                        value={formData.penjual_nama || ""}
                        onChange={(e) => updateField("penjual_nama", e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Tempat Lahir</label>
                      <input
                        value={formData.penjual_tempat_lahir || ""}
                        onChange={(e) =>
                          updateField("penjual_tempat_lahir", e.target.value)
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Tanggal Lahir</label>
                      <input
                        type="date"
                        value={formData.penjual_tanggal_lahir || ""}
                        onChange={(e) =>
                          updateField("penjual_tanggal_lahir", e.target.value)
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Pekerjaan</label>
                      <input
                        value={formData.penjual_pekerjaan || ""}
                        onChange={(e) =>
                          updateField("penjual_pekerjaan", e.target.value)
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Alamat Penjual</label>
                    <input
                      value={formData.penjual_alamat || ""}
                      onChange={(e) => updateField("penjual_alamat", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-emerald-200/80 shadow-sm space-y-3">
                  <h4 className="text-xs font-extrabold text-emerald-700 border-b border-emerald-100 pb-2">
                    B. Pembeli (Pihak Kedua)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Nama Lengkap</label>
                      <input
                        value={formData.pembeli_nama || ""}
                        onChange={(e) => updateField("pembeli_nama", e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Tempat Lahir</label>
                      <input
                        value={formData.pembeli_tempat_lahir || ""}
                        onChange={(e) =>
                          updateField("pembeli_tempat_lahir", e.target.value)
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Tanggal Lahir</label>
                      <input
                        type="date"
                        value={formData.pembeli_tanggal_lahir || ""}
                        onChange={(e) =>
                          updateField("pembeli_tanggal_lahir", e.target.value)
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Pekerjaan</label>
                      <input
                        value={formData.pembeli_pekerjaan || ""}
                        onChange={(e) =>
                          updateField("pembeli_pekerjaan", e.target.value)
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Alamat Pembeli</label>
                    <input
                      value={formData.pembeli_alamat || ""}
                      onChange={(e) => updateField("pembeli_alamat", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-violet-200/80 shadow-sm">
                <h4 className="text-xs font-extrabold text-violet-700 border-b border-violet-100 pb-2 mb-3">
                  C. Harga & Status Pembayaran
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Harga Pembelian (Rp)</label>
                    <input
                      placeholder="Contoh: 50.000.000"
                      value={formData.harga_pembelian || ""}
                      onChange={(e) => {
                        const formatted = formatRupiahInput(e.target.value);
                        const num = parseInt(
                          e.target.value.replace(/\D/g, ""),
                          10
                        );
                        setFormData((p) => ({
                          ...p,
                          harga_pembelian: formatted,
                          harga_terbilang:
                            num && !isNaN(num) ? `${terbilang(num)} Rupiah` : "",
                        }));
                      }}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Terbilang Otomatis</label>
                    <input
                      readOnly
                      placeholder="Terisi otomatis"
                      value={formData.harga_terbilang || ""}
                      className="w-full px-3.5 py-2.5 border border-emerald-200 rounded-xl text-xs bg-emerald-50 font-semibold text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Status Pembayaran</label>
                    <select
                      value={formData.status_bayar || "LUNAS"}
                      onChange={(e) => updateField("status_bayar", e.target.value)}
                      className={inputCls}
                    >
                      <option value="LUNAS">✅ LUNAS</option>
                      <option value="BELUM LUNAS">⚠️ BELUM LUNAS</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {layanan === "AHLIWARIS" && (
            <div className="bg-white rounded-2xl p-5 border border-amber-200/80 shadow-sm space-y-4">
              <h4 className="text-xs font-extrabold text-amber-800 border-b border-amber-100 pb-2">
                Data Almarhum & Daftar Ahli Waris
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>Nama Almarhum *</label>
                  <input
                    required
                    value={formData.almarhum_nama || ""}
                    onChange={(e) => updateField("almarhum_nama", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Nama Suami / Istri</label>
                  <input
                    value={formData.pasangan_nama || ""}
                    onChange={(e) => updateField("pasangan_nama", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Jumlah Anak</label>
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
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Terbilang</label>
                  <input
                    readOnly
                    value={formData.jumlah_anak_terbilang || ""}
                    className="w-full px-3.5 py-2.5 border border-amber-200 rounded-xl text-xs bg-amber-50 font-semibold"
                  />
                </div>
              </div>

              {jmlAnak > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {Array.from({ length: jmlAnak }, (_, idx) => {
                    const i = idx + 1;
                    return (
                      <div
                        key={i}
                        className="p-3.5 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2"
                      >
                        <div className="text-xs font-extrabold text-amber-900">
                          Anak ke-{i}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className={labelCls}>Nama</label>
                            <input
                              value={formData[`anak_${i}_nama`] || ""}
                              onChange={(e) =>
                                updateField(`anak_${i}_nama`, e.target.value)
                              }
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Tempat Lahir</label>
                            <input
                              value={formData[`anak_${i}_tempat_lahir`] || ""}
                              onChange={(e) =>
                                updateField(
                                  `anak_${i}_tempat_lahir`,
                                  e.target.value
                                )
                              }
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Tanggal Lahir</label>
                            <input
                              type="date"
                              value={formData[`anak_${i}_tanggal_lahir`] || ""}
                              onChange={(e) =>
                                updateField(
                                  `anak_${i}_tanggal_lahir`,
                                  e.target.value
                                )
                              }
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Pekerjaan</label>
                            <input
                              value={formData[`anak_${i}_pekerjaan`] || ""}
                              onChange={(e) =>
                                updateField(
                                  `anak_${i}_pekerjaan`,
                                  e.target.value
                                )
                              }
                              className={inputCls}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={labelCls}>Alamat</label>
                          <input
                            value={formData[`anak_${i}_alamat`] || ""}
                            onChange={(e) =>
                              updateField(`anak_${i}_alamat`, e.target.value)
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. Data Tanah + Batas & Saksi */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                  <MapPin className="w-4 h-4" />
                </span>
                <h4 className="text-xs font-extrabold text-slate-800">
                  Data Tanah & Lokasi
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Jenis Tanah</label>
                  <select
                    value={formData.jenis_tanah || ""}
                    onChange={(e) => updateField("jenis_tanah", e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Pilih Jenis Tanah</option>
                    {JENIS_TANAH_LIST.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Luas Tanah (M²)</label>
                  <input
                    type="number"
                    placeholder="Contoh: 500"
                    value={formData.luas_tanah || ""}
                    onChange={(e) => updateField("luas_tanah", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Dusun</label>
                  <select
                    value={formData.dusun || ""}
                    onChange={(e) => updateField("dusun", e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Pilih Dusun</option>
                    {DUSUN_LIST.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Tahun Perolehan / Meninggal</label>
                  <input
                    type="number"
                    placeholder="Contoh: 2024"
                    value={formData.tahun_pemberian || ""}
                    onChange={(e) =>
                      updateField("tahun_pemberian", e.target.value)
                    }
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Alamat Lokasi Tanah</label>
                <input
                  value={formData.alamat_tanah || ""}
                  onChange={(e) => updateField("alamat_tanah", e.target.value)}
                  placeholder="Contoh: Jalan Poros / Nama Kampung"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                  <Compass className="w-4 h-4" />
                </span>
                <h4 className="text-xs font-extrabold text-slate-800">
                  Batas Tanah & Saksi-Saksi
                </h4>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Batas Utara</label>
                  <input
                    value={formData.batas_utara || ""}
                    onChange={(e) => updateField("batas_utara", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Batas Timur</label>
                  <input
                    value={formData.batas_timur || ""}
                    onChange={(e) => updateField("batas_timur", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Batas Selatan</label>
                  <input
                    value={formData.batas_selatan || ""}
                    onChange={(e) => updateField("batas_selatan", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Batas Barat</label>
                  <input
                    value={formData.batas_barat || ""}
                    onChange={(e) => updateField("batas_barat", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Saksi 1</label>
                  <input
                    value={formData.saksi1_nama || ""}
                    onChange={(e) => updateField("saksi1_nama", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Saksi 2</label>
                  <input
                    value={formData.saksi2_nama || ""}
                    onChange={(e) => updateField("saksi2_nama", e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 6. Upload Dokumen */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <span className="p-1.5 rounded-lg bg-pink-100 text-pink-700">
                <UploadCloud className="w-4 h-4" />
              </span>
              <h4 className="text-xs font-extrabold text-slate-800">
                Upload Dokumen Persyaratan (Supabase Storage)
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                { key: "KK", label: "1. Kartu Keluarga (KK)", multi: false },
                { key: "KTP PIHAK 1", label: "2. KTP Pihak Pertama", multi: false },
                { key: "KTP PIHAK 2", label: "3. KTP Pihak Kedua", multi: false },
                { key: "DOKUMEN LAIN", label: "4. Dokumen Tambahan", multi: true },
              ].map((doc) => {
                const picked = filesMap[doc.key] || [];
                return (
                  <label
                    key={doc.key}
                    className="p-3.5 border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-xl bg-slate-50/70 hover:bg-indigo-50/30 cursor-pointer transition flex flex-col justify-between gap-2"
                  >
                    <span className="font-bold text-slate-700 text-[11px]">
                      {doc.label}
                    </span>
                    <input
                      type="file"
                      multiple={doc.multi}
                      accept=".pdf,image/*"
                      onChange={(e) => handleFileChange(doc.key, e.target.files)}
                      className="text-[10px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                    />
                    {picked.length > 0 && (
                      <span className="text-[10px] font-bold text-emerald-700 truncate">
                        ✓ {picked.length} file dipilih
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          {/* 7. Action Bar */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-xs transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Form</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-indigo-600/25 transition"
            >
              <Save className="w-4 h-4" />
              <span>
                {submitting
                  ? "Menyimpan ke Supabase..."
                  : targetRecord
                  ? `Simpan Perubahan ke ${layanan} (ID Tetap: ${targetRecord.id})`
                  : "Simpan Data Pendaftaran"}
              </span>
            </button>
          </div>
        </>
      )}
    </form>
  );
}
